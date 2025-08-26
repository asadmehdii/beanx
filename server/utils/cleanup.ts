import fs from 'fs';
import path from 'path';

const DEFAULT_SHORT_TTL_MS = 60_000; // 1 minute

function toAbsolute(p: string): string {
	if (!p) return p;
	return p.startsWith('/') ? p : path.join(process.cwd(), p.replace(/^\/+/, ''));
}

export function safeDeleteLocalFile(filePath: string): void {
	try {
		if (!filePath) return;
		const absolutePath = toAbsolute(filePath);
		if (fs.existsSync(absolutePath)) {
			fs.unlinkSync(absolutePath);
			console.log(`✅ Deleted local file: ${absolutePath}`);
		} else {
			console.log(`⚠️ Local file not found (skip): ${absolutePath}`);
		}
	} catch (error) {
		console.error(`❌ Error deleting local file: ${filePath}`, error);
	}
}

export function scheduleArtifactCleanup(paths: Array<string | null | undefined>, label: string, delayMs: number = DEFAULT_SHORT_TTL_MS): void {
	const uniquePaths = Array.from(new Set((paths || []).filter(Boolean) as string[]));
	if (uniquePaths.length === 0) return;

	const when = new Date(Date.now() + delayMs);
	console.log(`🗓️ Scheduling cleanup for ${label} in ${Math.round(delayMs / 1000)}s at ${when.toISOString()} →`, uniquePaths.map(p => toAbsolute(p)));

	setTimeout(() => {
		console.log(`🧹 Executing scheduled cleanup for ${label}`);
		for (const p of uniquePaths) {
			safeDeleteLocalFile(p);
		}
	}, delayMs);
} 