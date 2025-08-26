import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { google } from "googleapis";
import fs from "fs";
import path from "path";
import { getYouTubeRedirectUri } from "../routes.js";
import { eq, and, or } from "drizzle-orm";
import { connectedAccounts, videos, brands } from "../../shared/schema.js";
import express from "express";
import { isAuthenticated } from "../auth.js";
import { sql } from "drizzle-orm";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";
import { storage } from "../storage.js";
import { publishedVideos } from "../../shared/schema.js";

const router = express.Router();

// Sponsorship disclosure text that must be included in all descriptions
// const SPONSORSHIP_DISCLOSURE = "Sponsored by L'Oréal";

// Temporary directory for downloaded videos
const TEMP_DIR = path.join(process.cwd(), "temp");

// Ensure temp directory exists
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Fonction pour obtenir le texte de disclosure en fonction du brand_id
async function getSponsorshipDisclosure(brandId: number | null): Promise<string> {
  if (!brandId) {
    // Fallback si pas de brand_id
    return "Sponsored content";
  }
  
  try {
    // Récupérer le nom de la marque depuis la base de données
    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, brandId)
    });
    
    if (brand && brand.name) {
      return `Sponsored by ${brand.name}`;
    } else {
      // Fallback si la marque n'est pas trouvée
      return "Sponsored content";
    }
  } catch (error) {
    console.error("❌ Error fetching brand name for disclosure:", error);
    return "Sponsored content";
  }
}

// Fonction pour assurer que la description inclut le texte de disclosure
async function ensureSponsorshipDisclosure(description: string, brandId: number | null): Promise<string> {
  // Obtenir le texte de disclosure approprié
  const sponsorshipDisclosure = await getSponsorshipDisclosure(brandId);
  
  // Vérifier si la description commence déjà par le texte de disclosure
  if (description.trim().startsWith(sponsorshipDisclosure)) {
    return description;
  }
  
  // Ajouter le texte de disclosure au début, suivi d'une ligne vide
  return `${sponsorshipDisclosure}\n\n${description}`;
}

// Fonction pour s'assurer qu'un fichier vidéo local est disponible
async function ensureLocalVideoFile(video: any): Promise<{ localPath: string; cleanupNeeded: boolean }> {
  console.log(`🔍 Ensuring local video file for video ID ${video.id}`);
  
  // Vérifier si nous avons une URL S3 processée
  if (video.processedUrl && video.processedUrl.includes('s3.') && video.processedUrl.startsWith('http')) {
    console.log(`📥 Video has S3 processed URL: ${video.processedUrl}`);
    
    // Générer un nom de fichier temporaire unique
    const tempFilename = `youtube-upload-${uuidv4()}.mp4`;
    const tempFilePath = path.join(TEMP_DIR, tempFilename);
    
    try {
      // Télécharger le fichier depuis S3
      await downloadVideoToTemp(video.processedUrl, tempFilePath);
      console.log(`✅ Downloaded S3 video to local temp file: ${tempFilePath}`);
      return { localPath: tempFilePath, cleanupNeeded: true };
    } catch (error) {
      console.error(`❌ Failed to download S3 video:`, error);
      throw new Error(`Failed to download video from S3: ${(error as Error).message}`);
    }
  }
  
  // Vérifier si nous avons une URL locale
  if (video.processedUrl && !video.processedUrl.startsWith('http')) {
    const localPath = path.join(process.cwd(), video.processedUrl.replace(/^\//, ''));
    
    if (fs.existsSync(localPath)) {
      console.log(`✅ Found local processed video: ${localPath}`);
      return { localPath, cleanupNeeded: false };
    } else {
      console.error(`❌ Local processed video not found: ${localPath}`);
    }
  }
  
  // Essayer avec l'URL originale si l'URL processée n'est pas disponible
  if (video.url && !video.url.startsWith('http')) {
    const localPath = path.join(process.cwd(), video.url.replace(/^\//, ''));
    
    if (fs.existsSync(localPath)) {
      console.log(`✅ Found local original video: ${localPath}`);
      return { localPath, cleanupNeeded: false };
    } else {
      console.error(`❌ Local original video not found: ${localPath}`);
    }
  }
  
  // Si nous arrivons ici, aucun fichier vidéo n'a été trouvé
  const details = {
    videoId: video.id,
    processedUrl: video.processedUrl,
    localUrl: video.url,
    exists: false
  };
  
  console.error(`❌ No usable video file found:`, details);
  throw new Error(`Invalid video path. Could not find video file for ID ${video.id}`);
}

// Fonction pour télécharger une vidéo depuis une URL vers un fichier temporaire
async function downloadVideoToTemp(videoUrl: string, tempFilePath: string): Promise<void> {
  try {
    console.log(`📥 Downloading video from ${videoUrl} to ${tempFilePath}`);
    
    // Create a write stream for the temporary file
    const writer = fs.createWriteStream(tempFilePath);
    
    // Download the file using axios
    const response = await axios({
      method: 'GET',
      url: videoUrl,
      responseType: 'stream',
      timeout: 60000, // 60 seconds timeout
    });
    
    // Pipe the response stream to the file
    response.data.pipe(writer);
    
    // Return a promise that resolves when the file is fully downloaded
    return new Promise((resolve, reject) => {
      writer.on('finish', () => {
        console.log(`✅ Video downloaded successfully to ${tempFilePath}`);
        resolve();
      });
      writer.on('error', (err) => {
        console.error(`❌ Error writing video to temp file: ${err.message}`);
        reject(err);
      });
    });
  } catch (error) {
    console.error(`❌ Error downloading video: ${(error as Error).message}`);
    throw error;
  }
}

// Function to clean up temporary files
function cleanupTempFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log(`🧹 Temporary file deleted: ${filePath}`);
    }
  } catch (error) {
    console.warn(`⚠️ Failed to delete temporary file ${filePath}:`, error);
  }
}

// Ajouter une fonction pour effectuer toutes les vérifications avant l'upload
async function performPreUploadChecks(videoId: number, brandId: number | null): Promise<{
  success: boolean;
  videoRecord?: any;
  brand?: any;
  tempFilePath?: string;
  errorMessage?: string;
}> {
  try {
    console.log(`🔍 Performing pre-upload checks for video ID ${videoId}...`);
    
    // 1. Vérifier que la vidéo existe en base de données
    console.log(`  ⏳ Checking if video ID ${videoId} exists in database...`);
    const videoRecord = await storage.getVideoById(videoId);
    
    if (!videoRecord) {
      console.error(`  ❌ Video with ID ${videoId} not found in database`);
      return { 
        success: false, 
        errorMessage: `Video with ID ${videoId} not found in database` 
      };
    }
    
    console.log(`  ✅ Video found in database: ID=${videoRecord.id}, title=N/A`);
    
    // 2. Vérifier que nous avons un brandId
    const resolvedBrandId = brandId || videoRecord.brandId;
    
    if (!resolvedBrandId) {
      console.error(`  ❌ No brandId provided or found for video ID ${videoId}`);
      return { 
        success: false, 
        videoRecord, 
        errorMessage: 'BrandId is required for YouTube upload' 
      };
    }
    
    console.log(`  ✅ BrandId resolved: ${resolvedBrandId}`);
    
    // 3. Vérifier que le sponsor existe
    console.log(`  ⏳ Checking if brand ID ${resolvedBrandId} exists...`);
    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, resolvedBrandId)
    });
    
    if (!brand) {
      console.error(`  ❌ Brand with ID ${resolvedBrandId} not found in database`);
      return { 
        success: false, 
        videoRecord, 
        errorMessage: `Brand with ID ${resolvedBrandId} not found` 
      };
    }
    
    console.log(`  ✅ Brand found: ${brand.name} (ID: ${brand.id})`);
    
    // 4. Vérifier que nous avons un chemin de vidéo
    const videoPath = videoRecord.processedUrl || videoRecord.url;
    
    if (!videoPath) {
      console.error(`  ❌ No video path available for video ID ${videoId}`);
      return { 
        success: false, 
        videoRecord, 
        brand, 
        errorMessage: 'No video path available' 
      };
    }
    
    console.log(`  ✅ Video path found: ${videoPath}`);
    
    // 5. Vérifier si c'est une URL distante ou un chemin local
    const isRemoteUrl = videoPath.startsWith('http://') || videoPath.startsWith('https://');
    console.log(`  📝 Video location: ${isRemoteUrl ? 'Remote URL' : 'Local path'}`);
    
    // 6. Si c'est une URL distante, télécharger la vidéo
    let tempFilePath: string = '';
    
    if (isRemoteUrl) {
      console.log(`  ⏳ Downloading video from remote URL: ${videoPath}`);
      try {
        await downloadVideoToTemp(videoPath, tempFilePath);
        console.log(`  ✅ Video successfully downloaded to: ${tempFilePath}`);
      } catch (error) {
        console.error(`  ❌ Failed to download video: ${error instanceof Error ? error.message : 'Unknown error'}`);
        return { 
          success: false, 
          videoRecord, 
          brand, 
          errorMessage: `Failed to download video: ${error instanceof Error ? error.message : 'Unknown error'}` 
        };
      }
    } else {
      // Chemin local
      tempFilePath = path.join(process.cwd(), videoPath.replace(/^\//, ''));
      console.log(`  📝 Local video path: ${tempFilePath}`);
    }
    
    // 7. Vérifier que le fichier existe
    console.log(`  ⏳ Checking if video file exists at: ${tempFilePath}`);
    if (!fs.existsSync(tempFilePath)) {
      console.error(`  ❌ Video file not found at path: ${tempFilePath}`);
      return { 
        success: false, 
        videoRecord, 
        brand, 
        errorMessage: `Video file not found at path: ${tempFilePath}` 
      };
    }
    
    console.log(`  ✅ Video file exists and is accessible`);
    
    // 8. Vérifier la taille du fichier
    try {
      const stats = fs.statSync(tempFilePath);
      const fileSizeMB = stats.size / (1024 * 1024);
      console.log(`  📝 Video file size: ${fileSizeMB.toFixed(2)} MB`);
      
      if (fileSizeMB < 0.1) {
        console.warn(`  ⚠️ Warning: Video file is very small (${fileSizeMB.toFixed(2)} MB)`);
      }
      
      if (fileSizeMB > 2000) {
        console.warn(`  ⚠️ Warning: Video file is very large (${fileSizeMB.toFixed(2)} MB), YouTube upload might fail`);
      }
    } catch (error) {
      console.warn(`  ⚠️ Could not check file size: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
    
    // Toutes les vérifications ont réussi
    console.log(`✅ All pre-upload checks passed successfully`);
    
    return {
      success: true,
      videoRecord,
      brand,
      tempFilePath
    };
  } catch (error) {
    console.error(`❌ Error during pre-upload checks: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return {
      success: false,
      errorMessage: `Error during pre-upload checks: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

// Endpoint pour uploader une vidéo sur YouTube
router.post("/upload", isAuthenticated, async (req: Request, res: Response) => {
  // Variables pour le nettoyage
  let tempFilePath: string | null = null;
  let result: { localPath: string; cleanupNeeded: boolean } | null = null;
  
  try {
    const userId = (req as any).user?.id || (req.session as any)?.user?.id || (req.session as any)?.userId;
    if (!userId || isNaN(Number(userId))) {
      console.error(`❌ Missing or invalid userId in session for YouTube upload`, {
        sessionUserId: (req.session as any)?.userId,
        sessionUser: (req.session as any)?.user?.id,
        reqUser: (req as any).user?.id,
      });
      return res.status(401).json({
        success: false,
        message: 'User not authenticated for YouTube upload'
      });
    }
    
    // Valider les données d'entrée
    const uploadSchema = z.object({
      videoId: z.number().int().positive(),
      title: z.string().min(1, "Title is required"),
      description: z.string().default(""),
      tags: z.array(z.string()).optional(),
    });
    
    const uploadData = uploadSchema.parse(req.body);
    
    // Log initial avec le contexte complet
    console.log(`🎬 Starting YouTube upload process for video ID ${uploadData.videoId}`, {
      userId,
      videoId: uploadData.videoId,
      title: uploadData.title,
      platform: 'youtube'
    });
    
    // Récupérer les informations de la vidéo depuis la base de données
    const videoRecord = await storage.getVideoById(uploadData.videoId);
    
    if (!videoRecord) {
      console.error(`❌ Video with ID ${uploadData.videoId} not found in database`);
      return res.status(400).json({ 
        success: false,
        message: 'Video not found' 
      });
    }
    
    // Vérifier que la vidéo a un brand_id
    if (!videoRecord.brandId) {
      console.error(`❌ Video ${uploadData.videoId} has no brand_id`);
      return res.status(400).json({ 
        success: false,
        message: 'Brand ID is required for YouTube upload' 
      });
    }
    
    // Récupérer les informations de la marque
    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, videoRecord.brandId)
    });
    
    if (!brand) {
      console.error(`❌ Brand with ID ${videoRecord.brandId} not found for video ${uploadData.videoId}`);
      return res.status(400).json({ 
        success: false,
        message: 'Brand not found' 
      });
    }
    
    console.log(`✅ Found brand: ${brand.name} (ID: ${brand.id}) for video ${uploadData.videoId}`);
    
    // Obtenir un chemin de fichier local pour la vidéo
    try {
      result = await ensureLocalVideoFile(videoRecord);
      tempFilePath = result.localPath;
      
      console.log(`✅ Video file ready at: ${tempFilePath} (cleanup needed: ${result.cleanupNeeded})`);
    } catch (error) {
      console.error(`❌ Failed to ensure local video file:`, error);
      return res.status(400).json({ 
        success: false,
        message: error instanceof Error ? error.message : 'Failed to prepare video file' 
      });
    }
    
    // Mettre à jour le statut de la vidéo à "publishing"
    await db.execute(sql`
      UPDATE videos
      SET status = 'publishing'
      WHERE id = ${uploadData.videoId}
    `);
    
    console.log(`🔄 Updated video ${uploadData.videoId} status to 'publishing'`);
    
    // Préparer la description avec disclosure
    const userDescription = uploadData.description;
    const fullDescription = await ensureSponsorshipDisclosure(userDescription, brand.id);
    const sponsorshipText = await getSponsorshipDisclosure(brand.id);

    console.log(`📝 Using title: "${uploadData.title}"`);
    console.log(`📝 Using sponsorship disclosure: "${sponsorshipText}"`);

    // Récupérer le compte Google (YouTube) de l'utilisateur
    const accounts = await db.select()
      .from(connectedAccounts)
      .where(and(eq(connectedAccounts.userId, Number(userId)), eq(connectedAccounts.platform, 'youtube')))
      .limit(1);

    if (!accounts || accounts.length === 0) {
      console.error(`❌ No Google account connected for user ${userId}`);
      // Revenir à 'ready'
      await db.execute(sql`UPDATE videos SET status = 'ready' WHERE id = ${uploadData.videoId}`);
      return res.status(400).json({ success: false, message: 'Connect your Google account to publish to YouTube.' });
    }

    const account = accounts[0] as any;
    const accessToken = account.accessToken;
    const refreshToken = account.refreshToken;

    if (!accessToken) {
      console.error(`❌ Missing access token for user ${userId} Google account`);
      await db.execute(sql`UPDATE videos SET status = 'ready' WHERE id = ${uploadData.videoId}`);
      return res.status(400).json({ success: false, message: 'Missing YouTube access token. Please reconnect.' });
    }

    // OAuth2 client
    const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
    const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
    const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, process.env.GOOGLE_CALLBACK_URL || '');
    oauth2Client.setCredentials({ access_token: accessToken, refresh_token: refreshToken });

    // Client YouTube
    const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

    // Préparer les métadonnées (unlisted par défaut)
    const videoMetadata = {
      snippet: {
        title: uploadData.title,
        description: fullDescription,
        tags: [brand.name].filter(Boolean),
        categoryId: '22'
      },
      status: {
        privacyStatus: 'unlisted',
        selfDeclaredMadeForKids: false
      }
    };

    console.log(`🚀 YouTube upload start: title="${uploadData.title}", brandId=${brand.id}`);

    // Lancer l'upload résumable
    const mimeType = tempFilePath!.toLowerCase().endsWith('.mov') ? 'video/quicktime' : 'video/mp4';
    const videoStream = fs.createReadStream(tempFilePath!);

    let ytVideoId: string | null = null;
    let ytUrl: string | null = null;

    try {
      const uploadResp = await youtube.videos.insert({
        part: ['snippet', 'status'],
        requestBody: videoMetadata as any,
        media: { body: videoStream as any, mimeType }
      });

      const returnedId = (uploadResp.data as any)?.id;
      if (!returnedId) {
        throw new Error('YouTube API returned no video id');
      }

      ytVideoId = String(returnedId);
      ytUrl = `https://youtu.be/${ytVideoId}`;
      console.log(`✅ YouTube upload success: videoId=${ytVideoId}, url=${ytUrl}`);

      // Mettre à jour la vidéo (succès): published + external_url + cleanup_at 2h
      const cleanupAt = new Date();
      cleanupAt.setHours(cleanupAt.getHours() + 2);
      await db.execute(sql`
        UPDATE videos
        SET 
          status = 'published',
          external_url = ${ytUrl},
          cleanup_at = ${cleanupAt},
          storage_state = 's3'
        WHERE id = ${uploadData.videoId}
      `);
      console.log(`🕒 Cleanup scheduled at ${cleanupAt.toISOString()} (in 2 hours) for video ${uploadData.videoId}`);

      // Insérer dans published_videos via storage (propagation stricte + external_url)
      await storage.createPublishedVideo({
        userId: Number(userId),
        videoId: uploadData.videoId,
        platform: 'youtube',
        platformPostId: ytVideoId,
        postUrl: ytUrl,
        title: uploadData.title,
        description: fullDescription,
        brandId: brand.id,
        publishedAt: new Date(),
        externalVideoId: ytVideoId,
        externalUrl: ytUrl
      });
      console.log(`💾 DB publish saved for videoId=${uploadData.videoId}, external_url=${ytUrl}`);

      // Réponse succès
      return res.status(200).json({ success: true, videoUrl: ytUrl, videoId: ytVideoId, title: uploadData.title });
    } catch (apiErr: any) {
      console.error('❌ YouTube API upload failed', {
        message: apiErr?.message,
        responseStatus: apiErr?.response?.status,
        responseData: apiErr?.response?.data
      });
      // Revenir à ready et ne rien écrire dans published_videos
      await db.execute(sql`UPDATE videos SET status = 'ready' WHERE id = ${uploadData.videoId}`);
      return res.status(502).json({ success: false, message: 'YouTube upload failed', details: apiErr?.message });
    }
  } catch (error) {
    console.error('Error uploading video to YouTube:', error);
    
    // Clean up the temporary file if it exists and we created it
    if (tempFilePath && result?.cleanupNeeded) {
      try {
        fs.unlinkSync(tempFilePath);
        console.log(`🧹 Cleaned up temporary file: ${tempFilePath}`);
      } catch (cleanupError) {
        console.error(`⚠️ Failed to clean up temporary file: ${tempFilePath}`, cleanupError);
      }
    }
    
    res.status(500).json({ 
      success: false, 
      message: error instanceof Error ? error.message : 'Failed to upload to YouTube' 
    });
  }
});

// YouTube video registration endpoint (for client-side uploads)
router.post("/register", isAuthenticated, async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      videoId: z.string().min(1, "Video ID is required"),
      title: z.string().min(1, "Title is required"),
      description: z.string().min(1, "Description is required"),
      tags: z.array(z.string()).optional(),
      privacyStatus: z.string().optional(),
    });

    const videoData = schema.parse(req.body);
    
    // ALWAYS prepend the sponsorship disclosure
    const fullDescription = `${await getSponsorshipDisclosure(1)}\n\n${videoData.description}`; // Using default brand ID
    
    // Get the authenticated user's ID
    const userId = req.session.user?.id;
    
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }
    
    const videoUrl = `https://youtu.be/${videoData.videoId}`;
    
    // Save the video to the database
    await db.execute(sql`
      INSERT INTO published_videos 
      (video_id, user_id, title, description, platform, post_id, post_url, views, earnings, status) 
      VALUES 
      (${0}, ${userId}, ${videoData.title}, ${fullDescription}, ${'youtube'}, ${videoData.videoId}, ${videoUrl}, ${0}, ${0}, ${'Active'})
    `);
    
    // Return success
    res.status(200).json({
      success: true,
      videoUrl,
      videoId: videoData.videoId,
    });
  } catch (error) {
    console.error('Error registering YouTube video:', error);
    res.status(500).json({ 
      success: false, 
      message: error instanceof Error ? error.message : 'Failed to register YouTube video' 
    });
  }
});

export default router; 