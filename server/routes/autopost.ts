import express from "express";
import { z } from "zod";
import { storage } from "../storage.js";
import { isAuthenticated } from "../auth.js";
import { Request, Response } from "express";
import { db } from "../db.js";
import { publishedVideos } from "../../shared/schema.js";
import { google } from "googleapis";
import fs from "fs";
import path from "path";
import { getYouTubeRedirectUri } from "../routes.js";
import { eq, and, or } from "drizzle-orm";
import { connectedAccounts } from "../../shared/schema.js";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";

const router = express.Router();

// Temporary directory for downloaded videos
const TEMP_DIR = path.join(process.cwd(), "temp");

// Ensure temp directory exists
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Function to download a video from a URL to a local temporary file
async function downloadVideoToTemp(videoUrl: string): Promise<string> {
  try {
    // Generate a unique filename for the temporary file
    const tempFilename = `autopost-${uuidv4()}.mp4`;
    const tempFilePath = path.join(TEMP_DIR, tempFilename);
    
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
        resolve(tempFilePath);
      });
      writer.on('error', (err) => {
        console.error(`❌ Error writing video to temp file: ${err.message}`);
        reject(err);
      });
    });
  } catch (error) {
    console.error('❌ Error downloading video:', error);
    throw new Error(`Failed to download video: ${error instanceof Error ? error.message : 'Unknown error'}`);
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

// Schema for validating auto-post settings requests
const autoPostSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  platforms: z.object({
    youtube: z.boolean().optional(),
    twitter: z.boolean().optional(),
    instagram: z.boolean().optional(),
    tiktok: z.boolean().optional(),
  }).optional(),
  scheduleType: z.enum(['immediate', 'scheduled']).optional(),
  scheduledTime: z.string().optional().nullable(),
  defaultTitle: z.string().optional().nullable(),
  defaultDescription: z.string().optional().nullable(),
  defaultHashtags: z.array(z.string()).optional().nullable(),
});

// Get the current user's auto-post settings
router.get("/", isAuthenticated, async (req, res) => {
  try {
    const userId = req.user!.id;
    const settings = await storage.getAutoPostSettings(userId);
    
    if (!settings) {
      return res.status(404).json({ 
        message: "No auto-post settings found for this user",
        settings: null
      });
    }
    
    res.json({ settings });
  } catch (error) {
    console.error("Error fetching auto-post settings:", error);
    res.status(500).json({ message: "Failed to fetch auto-post settings" });
  }
});

// Create or update auto-post settings
router.post("/", isAuthenticated, async (req, res) => {
  try {
    const userId = req.user!.id;
    
    // Validate the request body
    const validation = autoPostSettingsSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        message: "Invalid auto-post settings", 
        errors: validation.error.errors 
      });
    }
    
    const settings = validation.data;
    
    // Check if settings already exist
    const existingSettings = await storage.getAutoPostSettings(userId);
    
    let updatedSettings;
    if (existingSettings) {
      // Update existing settings
      updatedSettings = await storage.updateAutoPostSettings(userId, {
        ...settings,
        scheduledTime: settings.scheduledTime || undefined, // Convert null to undefined
        defaultTitle: settings.defaultTitle || undefined, // Convert null to undefined
        defaultDescription: settings.defaultDescription || undefined, // Convert null to undefined
        defaultHashtags: settings.defaultHashtags || undefined, // Convert null to undefined
        platforms: {
          youtube: settings.platforms?.youtube ?? true,
          twitter: settings.platforms?.twitter ?? true,
          instagram: settings.platforms?.instagram ?? true,
          tiktok: settings.platforms?.tiktok ?? true,
        }
      });
    } else {
      // Create new settings
      updatedSettings = await storage.createAutoPostSettings(userId, {
        ...settings,
        scheduledTime: settings.scheduledTime || undefined, // Convert null to undefined
        defaultTitle: settings.defaultTitle || undefined, // Convert null to undefined
        defaultDescription: settings.defaultDescription || undefined, // Convert null to undefined
        defaultHashtags: settings.defaultHashtags || undefined, // Convert null to undefined
        platforms: {
          youtube: settings.platforms?.youtube ?? true,
          twitter: settings.platforms?.twitter ?? true,
          instagram: settings.platforms?.instagram ?? true,
          tiktok: settings.platforms?.tiktok ?? true,
        }
      });
    }
    
    res.json({ 
      message: "Auto-post settings updated successfully",
      settings: updatedSettings
    });
  } catch (error) {
    console.error("Error updating auto-post settings:", error);
    res.status(500).json({ message: "Failed to update auto-post settings" });
  }
});

// Reset auto-post settings to defaults
router.delete("/", isAuthenticated, async (req, res) => {
  try {
    const userId = req.user!.id;
    
    // Use updateAutoPostSettings with default values
    const defaultSettings = {
      enabled: false,
      platforms: {
        youtube: true,
        twitter: true,
        instagram: true,
        tiktok: true,
      },
      scheduleType: 'immediate' as const,
      scheduledTime: undefined,
      defaultTitle: undefined,
      defaultDescription: undefined,
      defaultHashtags: [] as string[],
    };
    
    const updatedSettings = await storage.updateAutoPostSettings(userId, defaultSettings);
    
    res.json({ 
      message: "Auto-post settings reset to defaults",
      settings: updatedSettings
    });
  } catch (error) {
    console.error("Error resetting auto-post settings:", error);
    res.status(500).json({ message: "Failed to reset auto-post settings" });
  }
});

// YouTube video upload endpoint
export async function uploadToYouTube(req: Request, res: Response) {
  let tempFilePath: string | null = null;
  
  try {
    const schema = z.object({
      videoPath: z.string(),
      title: z.string().min(1, "Title is required"),
      description: z.string().min(1, "Description is required"),
      tags: z.array(z.string()).optional(),
      privacyStatus: z.enum(["public", "unlisted", "private"]).default("unlisted"),
    });

    const uploadData = schema.parse(req.body);
    
    // Get the authenticated user's ID
    const userId = req.session.user?.id;
    
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }
    
    // Check if user has connected their YouTube account
    const [userAccount] = await db.select()
      .from(connectedAccounts)
      .where(
        and(
          eq(connectedAccounts.userId, userId),
          or(
            eq(connectedAccounts.platform, 'youtube'),
            eq(connectedAccounts.platform, 'google')
          )
        )
      );
    
    if (!userAccount || !userAccount.refreshToken) {
      return res.status(400).json({ 
        message: 'YouTube account not connected. Please connect your YouTube account first.' 
      });
    }
    
    // Extract video ID from the path if it's a number
    let videoId: number | null = null;
    const videoPathMatch = uploadData.videoPath.match(/videoId=(\d+)/);
    if (videoPathMatch && videoPathMatch[1]) {
      videoId = parseInt(videoPathMatch[1], 10);
    }
    
    // Get the video URL from the database or use the provided path
    let videoUrl = uploadData.videoPath;
    
    if (videoId) {
      // Get the video from the database
      const videoRecord = await storage.getVideoById(videoId);
      
      if (!videoRecord) {
        return res.status(404).json({ message: `Video with ID ${videoId} not found in database` });
      }
      
      // Use the processed URL if available, otherwise use the original URL
      videoUrl = videoRecord.processedUrl || videoRecord.url;
      console.log(`📊 Found video in database: ${JSON.stringify({
        id: videoRecord.id,
        url: videoRecord.url,
        processedUrl: videoRecord.processedUrl
      })}`);
    }
    
    // Check if the URL is a local path or a remote URL
    const isRemoteUrl = videoUrl.startsWith('http://') || videoUrl.startsWith('https://');
    
    if (isRemoteUrl) {
      console.log(`🌐 Video URL is remote: ${videoUrl}`);
      // Download the video to a temporary file
      tempFilePath = await downloadVideoToTemp(videoUrl);
    } else {
      console.log(`📂 Video URL is local: ${videoUrl}`);
      // Get the full path to the video file
      tempFilePath = videoUrl.startsWith('/') 
        ? path.join(process.cwd(), videoUrl.slice(1))
        : path.join(process.cwd(), videoUrl);
        
      // Check if the video file exists
      if (!fs.existsSync(tempFilePath)) {
        return res.status(404).json({ 
          message: 'Video file not found',
          details: `File does not exist at path: ${tempFilePath}`
        });
      }
    }
    
    // Create OAuth client with the tokens
    const oauth2Client = new google.auth.OAuth2(
      process.env.YOUTUBE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID,
      process.env.YOUTUBE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET,
      getYouTubeRedirectUri()
    );
    
    oauth2Client.setCredentials({
      refresh_token: userAccount.refreshToken
    });
    
    // Initialize YouTube API client
    const youtube = google.youtube({
      version: 'v3',
      auth: oauth2Client
    });
    
    console.log(`Uploading video to YouTube: ${uploadData.title}`);
    
    // Create a readable stream for the video file
    const fileSize = fs.statSync(tempFilePath).size;
    const fileStream = fs.createReadStream(tempFilePath);
    
    try {
      // Upload the video to YouTube
      const uploadResponse = await youtube.videos.insert({
        part: ['snippet', 'status'],
        requestBody: {
          snippet: {
            title: uploadData.title,
            description: uploadData.description,
            tags: uploadData.tags || [],
          },
          status: {
            privacyStatus: uploadData.privacyStatus,
          },
        },
        media: {
          body: fileStream,
        },
      });
      
      // Check if the upload was successful
      if (!uploadResponse.data.id) {
        throw new Error('Failed to upload video to YouTube');
      }
      
      const videoId = uploadResponse.data.id;
      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      
      // Save the video to the database
      await db.execute(
        `INSERT INTO published_videos 
         (video_id, user_id, title, description, platform, post_id, post_url, views, earnings, status) 
         VALUES 
         ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [0, userId, uploadData.title, uploadData.description, 'youtube', videoId, videoUrl, 0, 0, 'Active']
      );
      
      // Return the video details
      return res.status(200).json({
        success: true,
        videoId,
        videoUrl,
        title: uploadData.title,
        description: uploadData.description,
        tags: uploadData.tags || [],
        privacyStatus: uploadData.privacyStatus,
        publishedAt: new Date().toISOString(),
      });
    } finally {
      // Clean up the temporary file if it was downloaded
      if (isRemoteUrl && tempFilePath) {
        cleanupTempFile(tempFilePath);
      }
    }
  } catch (error) {
    console.error('Error uploading video to YouTube:', error);
    
    // Clean up the temporary file if it exists
    if (tempFilePath) {
      cleanupTempFile(tempFilePath);
    }
    
    res.status(500).json({ 
      success: false, 
      message: error instanceof Error ? error.message : 'Failed to upload video to YouTube' 
    });
  }
}

export default router;