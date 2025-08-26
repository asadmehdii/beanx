import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { deleteFromS3 } from '../server/utils/s3';

// Intervalle de vérification en millisecondes (par défaut: 1 minute)
const CHECK_INTERVAL = parseInt(process.env.CLEANUP_CHECK_INTERVAL || '60000', 10);

// Nombre maximum de vidéos à traiter par lot
const BATCH_SIZE = parseInt(process.env.CLEANUP_BATCH_SIZE || '10', 10);

const ONE_HOUR_MS = 60 * 60 * 1000;

function isOlderThan(filePath: string, ms: number): boolean {
	try {
		const stats = fs.statSync(filePath);
		return Date.now() - stats.mtime.getTime() > ms;
	} catch {
		return false;
	}
}

function deleteIfOld(filePath: string, label: string, ms: number) {
	try {
		if (fs.existsSync(filePath) && isOlderThan(filePath, ms)) {
			fs.unlinkSync(filePath);
			console.log(`🧹 Deleted old ${label}: ${filePath}`);
		}
	} catch (e) {
		console.warn(`⚠️ Failed to delete ${label}: ${filePath}`, e);
	}
}

function walkDir(dir: string, onFile: (p: string) => void) {
	if (!fs.existsSync(dir)) return;
	for (const entry of fs.readdirSync(dir)) {
		const p = path.join(dir, entry);
		try {
			const st = fs.statSync(p);
			if (st.isDirectory()) walkDir(p, onFile);
			else onFile(p);
		} catch {}
	}
}

async function purgeStaleArtifacts(): Promise<void> {
	try {
		console.log('🧽 Purging stale local artifacts (>1h)');
		// temp directory
		const tempDir = path.join(process.cwd(), 'temp');
		walkDir(tempDir, (p) => deleteIfOld(p, 'temp file', ONE_HOUR_MS));
		// frames under uploads/processed matching *_frame_*.jpg/png
		const processedDir = path.join(process.cwd(), 'uploads', 'processed');
		walkDir(processedDir, (p) => {
			if (/(_frame_).+\.(jpg|jpeg|png)$/i.test(p)) deleteIfOld(p, 'frame', ONE_HOUR_MS);
		});
		// wav/json transcripts anywhere under uploads
		const uploadsDir = path.join(process.cwd(), 'uploads');
		walkDir(uploadsDir, (p) => {
			if (/\.(wav|json)$/i.test(p)) deleteIfOld(p, 'stt artifact', ONE_HOUR_MS);
		});
	} catch (e) {
		console.warn('⚠️ Error during stale artifact purge', e);
	}
}

/**
 * Extrait la clé S3 à partir d'une URL S3
 */
function extractS3Key(url: string): string | null {
	if (!url || !url.includes('s3.') || !url.startsWith('http')) {
		return null;
	}
	try {
		const urlObj = new URL(url);
		const pathParts = urlObj.pathname.split('/');
		pathParts.shift();
		return pathParts.join('/');
	} catch (error) {
		console.error(`❌ Error extracting S3 key from URL: ${url}`, error);
		return null;
	}
}

/**
 * Supprime un fichier local
 */
function deleteLocalFile(filePath: string): void {
	try {
		const absolutePath = filePath.startsWith('/') 
			? filePath 
			: path.join(process.cwd(), filePath.replace(/^\//, ''));
		if (fs.existsSync(absolutePath)) {
			fs.unlinkSync(absolutePath);
			console.log(`✅ Deleted local file: ${absolutePath}`);
		} else {
			console.log(`⚠️ Local file not found: ${absolutePath}`);
		}
	} catch (error) {
		console.error(`❌ Error deleting local file: ${filePath}`, error);
	}
}

/**
 * Nettoie les fichiers associés à une vidéo
 */
async function cleanupVideoFiles(videoId: number, url: string, processedUrl: string): Promise<void> {
	console.log(`🧹 Cleaning up files for video ${videoId}`);
	if (url && !url.startsWith('http')) deleteLocalFile(url);
	if (processedUrl) {
		if (processedUrl.includes('s3.') && processedUrl.startsWith('http')) {
			const s3Key = extractS3Key(processedUrl);
			if (s3Key) {
				try {
					await deleteFromS3(s3Key);
					console.log(`✅ Deleted S3 object: ${s3Key}`);
				} catch (error) {
					console.error(`❌ Error deleting S3 object: ${s3Key}`, error);
				}
			}
		} else if (!processedUrl.startsWith('http')) {
			deleteLocalFile(processedUrl);
		}
	}
}

/**
 * Vérifie et nettoie les vidéos dont la date de nettoyage est passée
 */
async function checkAndCleanupVideos(): Promise<void> {
	try {
		console.log(`🔍 Checking for videos to clean up (${new Date().toISOString()})`);
		await purgeStaleArtifacts();
		const videosToCleanup = await db.execute(sql`
			SELECT 
				id, 
				url, 
				processed_url as "processedUrl", 
				status, 
				cleanup_at as "cleanupAt",
				external_url as "externalUrl",
				storage_state as "storageState"
			FROM videos
			WHERE status = 'published'
				AND cleanup_at IS NOT NULL
				AND cleanup_at < NOW()
			ORDER BY cleanup_at ASC
			LIMIT ${BATCH_SIZE}
		`);
		if (!videosToCleanup.rows || videosToCleanup.rows.length === 0) {
			console.log('✅ No videos to clean up at this time');
			return;
		}
		console.log(`🧹 Found ${videosToCleanup.rows.length} videos to clean up`);
		for (const video of videosToCleanup.rows) {
			try {
				if (!video.externalUrl) {
					console.log(`⚠️ Video ${video.id} has no external URL, skipping cleanup`);
					continue;
				}
				const cleanupTime = new Date(video.cleanupAt).getTime();
				const elapsedMinutes = Math.floor((Date.now() - cleanupTime) / (1000 * 60));
				console.log(`🕒 Video ${video.id} was scheduled for cleanup ${elapsedMinutes} minutes ago`);
				console.log(`📊 Video ${video.id} details: status=${video.status}, storageState=${video.storageState || 'unknown'}, externalUrl=${video.externalUrl ? 'present' : 'missing'}`);
				await cleanupVideoFiles(
					video.id, 
					video.url, 
					video.processedUrl
				);
				await db.execute(sql`
					UPDATE videos
					SET 
						cleanup_at = NULL,
						storage_state = 'cleaned'
					WHERE id = ${video.id}
				`);
				console.log(`✅ Video ${video.id} marked as cleaned up and storage_state set to 'cleaned'`);
			} catch (error) {
				console.error(`❌ Error cleaning up video ${video.id}:`, error);
			}
		}
	} catch (error) {
		console.error('❌ Error checking for videos to clean up:', error);
	}
}

function startCleanupWorker(): void {
	console.log(`🚀 Starting cleanup worker (interval: ${CHECK_INTERVAL}ms)`);
	// Purge stale local artifacts at startup
	purgeStaleArtifacts();
	// DB-driven cleanup check immediately
	checkAndCleanupVideos();
	setInterval(checkAndCleanupVideos, CHECK_INTERVAL);
}

if (require.main === module) {
	startCleanupWorker();
} else {
	module.exports = {
		checkAndCleanupVideos,
		cleanupVideoFiles,
		extractS3Key,
		deleteLocalFile,
		startCleanupWorker
	};
} 