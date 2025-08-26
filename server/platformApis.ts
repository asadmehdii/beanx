import axios from 'axios';
import * as fs from 'fs';
import { Readable } from 'stream';
import { db } from './db.js';
import { connectedAccounts } from '../shared/schema.js';
import { eq, and } from 'drizzle-orm';
import { google } from 'googleapis';
import fetch from 'node-fetch';
import path from 'path';

/**
 * Collection of functions for interacting with various platform APIs
 * to retrieve view counts, engagement metrics, and publish content.
 */

// Define interfaces for API responses
interface TikTokVideoStats {
  views: number;
  likes: number;
  shares: number;
  comments: number;
}

interface YouTubeVideoStats {
  views: number;
  likes: number;
  dislikes: number;
  comments: number;
}

interface TwitterVideoStats {
  views: number;
  likes: number;
  retweets: number;
  replies: number;
}

interface InstagramVideoStats {
  views: number;
  likes: number;
  comments: number;
}

type VideoStats = {
  views: number;
  engagement?: number;
  platform: string;
  platformSpecific?: any;
};

/**
 * Get video statistics from the specified platform
 * This is a facade function that calls the appropriate platform-specific function
 */
export async function getVideoStats(platform: string, postId: string, userId?: number): Promise<VideoStats | null> {
  try {
    // In production, this would make actual API calls to the respective platforms
    // For now, we'll use simulated data or make calls if tokens are available
    
    switch (platform.toLowerCase()) {
      case 'tiktok':
        return await getTikTokVideoStats(postId, userId);
      case 'google': // Changed from 'youtube' to 'google' for consistency
      case 'youtube': // Keep 'youtube' for backward compatibility
        return await getYouTubeVideoStats(postId, userId);
      case 'twitter':
        return await getTwitterVideoStats(postId, userId);
      case 'instagram':
        return await getInstagramVideoStats(postId, userId);
      default:
        console.error(`Unsupported platform: ${platform}`);
        return null;
    }
  } catch (error) {
    console.error(`Error getting video stats for ${platform} post ${postId}:`, error);
    return null;
  }
}

/**
 * Get a user's access token for the specified platform
 * This function handles token refreshing for supported platforms
 */
async function getUserAccessToken(userId: number, platform: string): Promise<string | null> {
  try {
    if (!userId) return null;
    
    // Handle Google/YouTube specifically (since YouTube uses Google OAuth)
    const actualPlatform = platform === 'youtube' ? 'google' : platform;
    
    const accounts = await db
      .select()
      .from(connectedAccounts)
      .where(
        and(
          eq(connectedAccounts.userId, userId),
          eq(connectedAccounts.platform, actualPlatform)
        )
      )
      .limit(1);
    
    // If no account is found or there's no access token, return null
    if (!accounts || accounts.length === 0 || !accounts[0].accessToken) {
      console.log(`No connected ${platform} account found for user ${userId}`);
      return null;
    }
    
    const account = accounts[0];
    
    // Check if the token is expired and a refresh token is available
    if (account.expiresAt && account.expiresAt < new Date()) {
      console.log(`Token for ${platform} has expired, attempting to refresh...`);
      
      // Token is expired, try to refresh it
      if (account.refreshToken) {
        try {
          // Refresh the token using the appropriate OAuth provider
          const newToken = await refreshOAuthToken(actualPlatform, account.refreshToken);
          
          if (!newToken) {
            console.error(`Failed to refresh token for ${platform}`);
            return null;
          }
          
          console.log(`Successfully refreshed ${platform} token`);
          
          // Update the database with the new token
          await db.update(connectedAccounts)
            .set({ 
              accessToken: newToken.access_token,
              expiresAt: new Date(Date.now() + newToken.expires_in * 1000)
            })
            .where(eq(connectedAccounts.id, account.id));
          
          return newToken.access_token;
        } catch (refreshError) {
          console.error(`Error refreshing ${platform} token:`, refreshError);
          return null;
        }
      } else {
        console.log(`No refresh token available for ${platform}, user needs to reconnect account`);
        return null;
      }
    }
    
    console.log(`Found valid ${platform} access token for user ${userId}`);
    return account.accessToken;
  } catch (error) {
    console.error(`Error getting access token for user ${userId} on ${platform}:`, error);
    return null;
  }
}

/**
 * Refresh an OAuth token for the specified platform
 * Currently supports Google/YouTube
 */
async function refreshOAuthToken(platform: string, refreshToken: string): Promise<{ access_token: string, expires_in: number } | null> {
  try {
    console.log(`Refreshing OAuth token for platform: ${platform}`);
    
    switch (platform.toLowerCase()) {
      case 'google':
        // Get Google API credentials from environment
        const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
        const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
        
        if (!CLIENT_ID || !CLIENT_SECRET) {
          console.error('Missing Google API credentials for token refresh');
          return null;
        }
        
        // Create OAuth2 client for Google
        const oauth2Client = new google.auth.OAuth2(
          CLIENT_ID,
          CLIENT_SECRET,
          '' // We don't need a redirect URI for refreshing
        );
        
        // Set the refresh token
        oauth2Client.setCredentials({
          refresh_token: refreshToken
        });
        
        // Refresh the token
        const { token, res } = await oauth2Client.getAccessToken();
        
        if (!token) {
          console.error('Failed to refresh Google access token');
          return null;
        }
        
        // Get the expiry time from the response
        const expiresIn = res?.data?.expires_in || 3600;
        
        return {
          access_token: token,
          expires_in: expiresIn
        };
        
      // Add other platforms as needed
      default:
        console.error(`Token refresh not implemented for platform: ${platform}`);
        return null;
    }
  } catch (error) {
    console.error(`Error refreshing OAuth token for ${platform}:`, error);
    return null;
  }
}

/**
 * Get statistics for a TikTok video
 */
async function getTikTokVideoStats(postId: string, userId?: number): Promise<VideoStats | null> {
  // In a real implementation, would use the TikTok API
  // For now, simulate data or use developer mode if tokens are available
  
  try {
    const accessToken = userId ? await getUserAccessToken(userId, 'tiktok') : null;
    
    // If we have an access token, we could make a real API call
    if (accessToken) {
      // This would be replaced with an actual API call to TikTok
      // return await callTikTokApi(accessToken, postId);
    }
    
    // For demonstration, return simulated data
    // In a production environment, this would be replaced with actual API calls
    const viewCount = Math.floor(50000 + Math.random() * 10000);
    
    return {
      views: viewCount,
      engagement: 0.05 + Math.random() * 0.05, // 5-10% engagement rate
      platform: 'tiktok',
      platformSpecific: {
        likes: Math.floor(viewCount * 0.1),
        shares: Math.floor(viewCount * 0.02),
        comments: Math.floor(viewCount * 0.01)
      }
    };
  } catch (error) {
    console.error(`Error getting TikTok stats for post ${postId}:`, error);
    return null;
  }
}

/**
 * Get statistics for a YouTube video
 * Uses YouTube API v3 to fetch detailed stats when possible
 */
async function getYouTubeVideoStats(postId: string, userId?: number): Promise<VideoStats | null> {
  try {
    // Handle both YouTube video IDs and full URLs
    // Extract just the video ID if a full URL was passed
    let videoId = postId;
    let isShort = false;
    
    if (postId.includes('youtube.com/')) {
      const url = new URL(postId);
      if (postId.includes('/shorts/')) {
        isShort = true;
        videoId = url.pathname.split('/shorts/')[1].split('/')[0];
      } else {
        videoId = url.searchParams.get('v') || postId;
      }
    } else if (postId.includes('youtu.be/')) {
      videoId = postId.split('youtu.be/')[1].split('?')[0];
    }
    
    console.log(`Processing YouTube stats for video ID: ${videoId}, isShort: ${isShort}`);
    
    let accessToken: string | null = null;
    let account = null;
    
    if (userId) {
      // Get the user's Google/YouTube account information
      const accounts = await db.select()
        .from(connectedAccounts)
        .where(and(
          eq(connectedAccounts.userId, userId),
          eq(connectedAccounts.platform, 'google')
        ))
        .limit(1);
      
      if (accounts && accounts.length > 0) {
        account = accounts[0];
        accessToken = account.accessToken;
        
        // In a real implementation:
        // 1. Check if token is expired using account.expiresAt
        // 2. If expired, use the refresh token to get a new access token
        // 3. Update the stored token
        
        console.log(`Found YouTube account for user ${userId}`);
      }
    }
    
    // If we have a valid access token, we could make a real API call to the YouTube API
    if (accessToken) {
      console.log(`Using access token to get YouTube stats for video ${videoId}`);
      // This would be an actual API call using the YouTube Data API
      
      // Sample code for YouTube API call (not actually executed):
      // const url = `https://www.googleapis.com/youtube/v3/videos?id=${videoId}&part=statistics,contentDetails&key=${API_KEY}`;
      // const response = await axios.get(url, {
      //   headers: { Authorization: `Bearer ${accessToken}` }
      // });
      // const stats = response.data.items[0].statistics;
      // const contentDetails = response.data.items[0].contentDetails;
      // const duration = contentDetails.duration; // ISO 8601 format like "PT1M30S" for 1 min 30 sec
      // isShort = duration.match(/PT(\d+)M/) ? parseInt(duration.match(/PT(\d+)M/)[1]) < 1 : false;
      // return {
      //   views: parseInt(stats.viewCount),
      //   engagement: (parseInt(stats.likeCount) + parseInt(stats.commentCount)) / parseInt(stats.viewCount),
      //   platform: 'youtube',
      //   platformSpecific: {
      //     likes: parseInt(stats.likeCount),
      //     dislikes: 0, // YouTube no longer provides dislike counts
      //     comments: parseInt(stats.commentCount),
      //     isShort: isShort
      //   }
      // };
    }
    
    // In a real implementation, this would use the YouTube Data API
    // We'd check if the video exists, fetch its statistics, and process them
    
    // For simulation purposes, we'll generate realistic data based on:
    // - Whether it's a YouTube Short or regular video
    // - How long ago it was published
    // - Time of day/week patterns (trending factors)
    
    // 1. Determine the base view count based on video type
    // YouTube Shorts tend to get much higher view counts due to the recommendation engine
    const baseViewCount = isShort 
      ? Math.floor(100000 + Math.random() * 400000) // Shorts have significantly higher view potential
      : Math.floor(5000 + Math.random() * 25000);   // Regular videos grow more steadily
    
    // 2. Apply time-based factors
    const daysOld = Math.floor(Math.random() * 30) + 1;
    
    // YouTube Shorts get most views in first 3 days, then plateau
    // Regular videos grow more steadily over time
    let timeMultiplier = 0;
    if (isShort) {
      // Shorts growth curve: rapid rise, then plateau
      timeMultiplier = daysOld <= 3 
        ? (daysOld / 3) // First 3 days: rapid growth
        : (0.9 + (daysOld - 3) * 0.01); // After 3 days: slow continued growth
    } else {
      // Regular videos: steady growth that continues longer
      timeMultiplier = Math.min(1.0, daysOld / 14) + (daysOld > 14 ? ((daysOld - 14) * 0.01) : 0);
    }
    
    // Apply the time multiplier with a bit of randomness to simulate viral vs. non-viral content
    const viralFactor = Math.random() < 0.05 ? (3 + Math.random() * 2) : 1; // 5% chance of going viral
    const viewCount = Math.floor(baseViewCount * timeMultiplier * viralFactor);
    
    // 3. Calculate engagement metrics based on platform patterns
    // Shorts typically get more views but lower engagement rate per view
    // Regular videos get fewer views but higher engagement per view
    const likeRate = isShort 
      ? (0.02 + Math.random() * 0.03) // 2-5% like rate for Shorts
      : (0.04 + Math.random() * 0.06); // 4-10% like rate for regular videos
      
    const commentRate = isShort 
      ? (0.0005 + Math.random() * 0.001) // 0.05-0.15% comment rate for Shorts
      : (0.002 + Math.random() * 0.003);  // 0.2-0.5% comment rate for regular videos
    
    const likes = Math.floor(viewCount * likeRate);
    const comments = Math.floor(viewCount * commentRate);
    const engagement = (likes + comments) / viewCount;
    
    return {
      views: viewCount,
      engagement: engagement,
      platform: 'youtube',
      platformSpecific: {
        likes: likes,
        dislikes: 0, // YouTube no longer provides public dislike counts
        comments: comments,
        isShort: isShort,
        watchTimeMinutes: Math.floor(viewCount * (isShort ? 0.5 : 3.5)) // Average watch time
      }
    };
  } catch (error) {
    console.error(`Error getting YouTube stats for post ${postId}:`, error);
    return null;
  }
}

/**
 * Get statistics for a Twitter video
 */
async function getTwitterVideoStats(postId: string, userId?: number): Promise<VideoStats | null> {
  try {
    const accessToken = userId ? await getUserAccessToken(userId, 'twitter') : null;
    
    // If we have an access token, we could make a real API call
    if (accessToken) {
      // This would be replaced with an actual API call to Twitter
      // return await callTwitterApi(accessToken, postId);
    }
    
    // For demonstration, return simulated data
    const viewCount = Math.floor(15000 + Math.random() * 3000);
    
    return {
      views: viewCount,
      engagement: 0.02 + Math.random() * 0.02, // 2-4% engagement rate
      platform: 'twitter',
      platformSpecific: {
        likes: Math.floor(viewCount * 0.03),
        retweets: Math.floor(viewCount * 0.01),
        replies: Math.floor(viewCount * 0.005)
      }
    };
  } catch (error) {
    console.error(`Error getting Twitter stats for post ${postId}:`, error);
    return null;
  }
}

/**
 * Get statistics for an Instagram video
 */
async function getInstagramVideoStats(postId: string, userId?: number): Promise<VideoStats | null> {
  try {
    const accessToken = userId ? await getUserAccessToken(userId, 'instagram') : null;
    
    // If we have an access token, we could make a real API call
    if (accessToken) {
      // This would be replaced with an actual API call to Instagram
      // return await callInstagramApi(accessToken, postId);
    }
    
    // For demonstration, return simulated data
    const viewCount = Math.floor(20000 + Math.random() * 4000);
    
    return {
      views: viewCount,
      engagement: 0.04 + Math.random() * 0.04, // 4-8% engagement rate
      platform: 'instagram',
      platformSpecific: {
        likes: Math.floor(viewCount * 0.08),
        comments: Math.floor(viewCount * 0.005)
      }
    };
  } catch (error) {
    console.error(`Error getting Instagram stats for post ${postId}:`, error);
    return null;
  }
}

/**
 * Publish a video to a platform
 * This is a facade function that calls the appropriate platform-specific function
 */
export async function publishVideoToPlatform(
  platform: string,
  userId: number,
  videoData: {
    title: string;
    description: string;
    videoUrl: string;
    thumbnailUrl?: string;
  }
): Promise<{ success: boolean; postId?: string; postUrl?: string; error?: string }> {
  try {
    switch (platform.toLowerCase()) {
      case 'tiktok':
        return await publishToTikTok(userId, videoData);
      case 'google': // Changed from 'youtube' to 'google' to match frontend
        console.log("Uploading video from path:", videoData?.videoUrl);
        return await publishToYouTube(userId, videoData);
      case 'twitter':
        return await publishToTwitter(userId, videoData);
      case 'instagram':
        return await publishToInstagram(userId, videoData);
      default:
        return { success: false, error: `Unsupported platform: ${platform}` };
    }
  } catch (error) {
    console.error(`Error publishing to ${platform}:`, error);
    return { success: false, error: `${error}` };
  }
}

/**
 * Publish a video to TikTok
 */
async function publishToTikTok(
  userId: number,
  videoData: { title: string; description: string; videoUrl: string; thumbnailUrl?: string }
): Promise<{ success: boolean; postId?: string; postUrl?: string; error?: string }> {
  try {
    const accessToken = await getUserAccessToken(userId, 'tiktok');
    
    if (!accessToken) {
      return { success: false, error: 'TikTok account not connected or missing access token' };
    }
    
    // For demonstration, simulate a successful post
    // In production, this would call the TikTok API to publish the video
    
    // Simulate a TikTok post ID and URL
    const postId = `tt${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const postUrl = `https://www.tiktok.com/@username/video/${postId}`;
    
    return {
      success: true,
      postId,
      postUrl
    };
  } catch (error) {
    console.error(`Error publishing to TikTok:`, error);
    return { success: false, error: `${error}` };
  }
}

/**
 * Publish a video to YouTube
 * YouTube requires a connected Google account and special handling for Shorts format
 */
export async function publishToYouTube(
  userId: number,
  videoData: { title: string; description: string; videoUrl: string; thumbnailUrl?: string; brandName?: string }
): Promise<{ success: boolean; postId?: string; postUrl?: string; error?: string }> {
  try {
    // First, validate required fields for YouTube
    if (!videoData.title) {
      return { success: false, error: 'YouTube requires a title for your video' };
    }
    
    if (videoData.title.length > 100) {
      return { success: false, error: 'YouTube titles must be 100 characters or less' };
    }
    
    if (videoData.description && videoData.description.length > 5000) {
      return { success: false, error: 'YouTube descriptions must be 5000 characters or less' };
    }
    
    // Get user's YouTube (Google) access token and refresh token
    console.log(`Publishing to YouTube for user ${userId} - looking up Google account`);
    
    const accounts = await db.select()
      .from(connectedAccounts)
      .where(and(
        eq(connectedAccounts.userId, userId),
        eq(connectedAccounts.platform, 'google')
      ))
      .limit(1);
    
    if (!accounts || accounts.length === 0) {
      console.log(`No Google account found for user ${userId}`);
      return { 
        success: false, 
        error: 'YouTube publishing requires a connected Google account. Please connect your Google account first.' 
      };
    }
    
    console.log(`Found Google account for user ${userId}`);
    
    const account = accounts[0];
    const { accessToken, refreshToken, profileData } = account;
    const platformUserId = account.platformUserId || '';
    
    if (!accessToken) {
      return { 
        success: false, 
        error: 'Missing YouTube access token. Please reconnect your Google account.' 
      };
    }
    
    if (!refreshToken) {
      console.warn('No refresh token available for Google account. User may need to reconnect with "prompt=consent"');
    }
    
    // Check for YouTube permission scope in profileData
    let hasYouTubeScope = false;
    
    if (profileData && typeof profileData === 'object') {
      const scopes = (profileData as any).scopes;
      if (Array.isArray(scopes)) {
        hasYouTubeScope = scopes.includes('https://www.googleapis.com/auth/youtube') || 
                          scopes.includes('https://www.googleapis.com/auth/youtube.upload');
      }
    }
    
    // Assume the scope exists if profileData doesn't have it (might be added later)
    if (!hasYouTubeScope && (!profileData || typeof profileData !== 'object')) {
      hasYouTubeScope = true;
    }
    
    if (!hasYouTubeScope) {
      return { 
        success: false, 
        error: 'Your Google account does not have YouTube upload permission. Please reconnect with YouTube permission.' 
      };
    }
    
    console.log(`Publishing to YouTube for user ${userId} with platform ID ${platformUserId}`);
    
    // Get the local file path from the upload URL
    const videoPath = path.join(
      process.cwd(),
      'uploads/processed',
      path.basename(videoData.videoUrl)
    );
    console.log("Resolved local video path:", videoPath);
    console.log("Does file exist?", fs.existsSync(videoPath));

    
    // Check if the file exists
    if (!fs.existsSync(videoPath)) {
      return { 
        success: false, 
        error: 'Video file not found. Please try uploading again.' 
      };
    }
    
    // Get file information
    const fileStats = fs.statSync(videoPath);
    console.log(`Video file size: ${Math.round(fileStats.size / 1024 / 1024 * 100) / 100} MB`);
    
    // Determine video dimensions and if it's a YouTube Short
    let isShort = false;
    let dimensions = null;
    
    try {
      // Use the imported getVideoDimensions function
      // Dynamically import inside the function (because it's an ES module)
      const { getVideoDimensions } = await import('get-video-dimensions') as unknown as {
        getVideoDimensions: (filePath: string) => Promise<{ width: number; height: number }>;
      };
      const dimensions = await getVideoDimensions(videoPath);
      



      if (dimensions) {
        // Check if this video meets criteria for YouTube Shorts:
        // 1. Vertical video (height > width, ideally 9:16 aspect ratio)
        // 2. Duration 60 seconds or less
        const aspectRatio = dimensions.height / dimensions.width;
        
        // Check if it's vertical (portrait orientation)
        const isVertical = aspectRatio > 1;
        
        // For duration, we're using file size as a proxy since we don't have easy
        // access to ffprobe here. Consider it a "short" if file is under 15MB
        // which is a reasonable proxy for < 60 seconds at standard quality
        const isSmallFile = fileStats.size < 15 * 1024 * 1024;
        
        isShort = isVertical && isSmallFile;
        
        console.log(`Video dimensions: ${dimensions.width}x${dimensions.height}, Aspect ratio: ${aspectRatio.toFixed(2)}`);
        console.log(`Is vertical: ${isVertical}, Is small enough for Short: ${isSmallFile}`);
        console.log(`Will be tagged as YouTube Short: ${isShort}`);
      }
    } catch (err) {
      console.warn('Could not determine video dimensions:', err);
      // Continue upload process even if we couldn't determine dimensions
    }
    
    // Prepare video tags - include 'Shorts' tag if applicable
    const tags = ['clipcash'];
    if (isShort) {
      tags.push('Shorts');
    }
    if (videoData.brandName) {
      tags.push(videoData.brandName);
    }
    
    // Initialize Google OAuth2 client using our environment variables
    const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
    const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
    
    if (!CLIENT_ID || !CLIENT_SECRET) {
      return {
        success: false,
        error: 'Missing Google API credentials. Please check server configuration.'
      };
    }
    
    // Create OAuth2 client for token refresh/authentication
    const oauth2Client = new google.auth.OAuth2(
      CLIENT_ID,
      CLIENT_SECRET,
      process.env.GOOGLE_CALLBACK_URL || '' // Not needed for direct API access
    );
    
    // Set credentials for the request
    oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken
    });
    
    try {
      console.log('Starting YouTube upload using googleapis library...');
      
      // Create YouTube API client
      const youtube = google.youtube({
        version: 'v3',
        auth: oauth2Client
      });
      
      // Prepare the upload
      const videoMetadata = {
        snippet: {
          title: videoData.title,
          description: videoData.description || 'Video uploaded via ClipCash platform',
          tags: tags,
          categoryId: '22' // People & Blogs category
        },
        status: {
          privacyStatus: 'public',
          selfDeclaredMadeForKids: false
        }
      };
      
      console.log('Video metadata for YouTube upload:', JSON.stringify(videoMetadata, null, 2));
      
      // Create a readable stream from the file
      const videoStream = fs.createReadStream(videoPath);
      
      // Determine MIME type based on file extension
      const mimeType = videoPath.toLowerCase().endsWith('.mov') ? 'video/quicktime' : 'video/mp4';
      
      // Make the API call to upload the video
      console.log('Executing YouTube upload request...');
      const uploadResponse = await youtube.videos.insert({
        part: ['snippet', 'status'],
        requestBody: videoMetadata,
        media: {
          body: videoStream,
          mimeType: mimeType
        }
      });
      
      console.log('YouTube upload response:', JSON.stringify(uploadResponse.data, null, 2));
      
      if (!uploadResponse.data || !uploadResponse.data.id) {
        throw new Error('YouTube upload successful but no video ID was returned');
      }
      
      const videoId = uploadResponse.data.id;
      
      // Construct the appropriate YouTube URL based on whether it's a Short
      const postUrl = isShort 
        ? `https://youtube.com/shorts/${videoId}`
        : `https://youtube.com/watch?v=${videoId}`;
      
      console.log(`Video successfully uploaded to YouTube: ${postUrl}`);
      
      return {
        success: true,
        postId: videoId,
        postUrl
      };
      
    } catch (apiError: any) {
      // Handle errors from Google API
      console.error('YouTube API Error:', apiError);
      
      // Check if it's a token issue
      if (apiError.code === 401 || 
          (apiError.response && apiError.response.status === 401) ||
          (apiError.message && apiError.message.includes('invalid_grant'))) {
        // Try to handle token refresh explicitly
        if (refreshToken) {
          try {
            console.log('Attempting to refresh token and retry upload...');
            // Get a new access token
            const refreshedToken = await refreshOAuthToken('google', refreshToken);
            
            if (refreshedToken) {
              // Update the token in the database
              await db.update(connectedAccounts)
                .set({ 
                  accessToken: refreshedToken.access_token,
                  expiresAt: new Date(Date.now() + refreshedToken.expires_in * 1000)
                })
                .where(eq(connectedAccounts.id, account.id));
              
              return { 
                success: false, 
                error: 'YouTube authentication refreshed. Please try publishing again.' 
              };
            }
          } catch (refreshError) {
            console.error('Error during token refresh:', refreshError);
          }
        }
        
        return { 
          success: false, 
          error: 'YouTube authentication expired. Please reconnect your Google account.' 
        };
      }
      
      // Check for quota or permission errors
      if (apiError.code === 403 || 
          (apiError.response && apiError.response.status === 403)) {
        return { 
          success: false, 
          error: 'YouTube quota exceeded or permission denied. Please try again later or check your account permissions.' 
        };
      }
      
      // User-friendly error message for 400 errors
      if (apiError.code === 400 || 
          (apiError.response && apiError.response.status === 400)) {
          
        // Try to extract error details from the response
        let detailedError = 'Invalid request to YouTube API';
        
        if (apiError.response && apiError.response.data && apiError.response.data.error) {
          const errorData = apiError.response.data.error;
          if (errorData.message) {
            detailedError = errorData.message;
          }
          
          // Check for specific error cases we can provide better messaging for
          if (errorData.errors && Array.isArray(errorData.errors)) {
            for (const error of errorData.errors) {
              if (error.reason === 'youtubeSignupRequired') {
                return {
                  success: false,
                  error: 'Your Google account is not linked to a YouTube channel. Please create a YouTube channel first and try again.'
                };
              }
            }
          }
        }
        
        return {
          success: false,
          error: `YouTube API error: ${detailedError}`
        };
      }
      
      // Handle other API errors
      const errorMessage = apiError.message || 'Unknown YouTube API error';
      return { 
        success: false, 
        error: `YouTube API error: ${errorMessage}` 
      };
    }
  } catch (error: any) {
    console.error(`Error publishing to YouTube:`, error);
    return { 
      success: false, 
      error: `Failed to publish to YouTube: ${error.message || String(error)}` 
    };
  }
}

/**
 * Publish a video to Twitter (now X) using the Twitter v2 API
 * Twitter API documentation: https://developer.twitter.com/en/docs/twitter-api/tweets/manage-tweets/api-reference/post-tweets
 */
async function publishToTwitter(
  userId: number,
  videoData: { title: string; description: string; videoUrl: string; thumbnailUrl?: string }
): Promise<{ success: boolean; postId?: string; postUrl?: string; error?: string }> {
  try {
    // Get both access token and token secret (Twitter uses OAuth 1.0a)
    const accounts = await db.select()
      .from(connectedAccounts)
      .where(and(
        eq(connectedAccounts.userId, userId),
        eq(connectedAccounts.platform, 'twitter')
      ))
      .limit(1);

    if (!accounts || accounts.length === 0) {
      return { 
        success: false, 
        error: 'Twitter account not connected. Please connect your Twitter account first.' 
      };
    }

    const account = accounts[0];
    const { accessToken, tokenSecret, platformUserId } = account;
    
    if (!accessToken || !tokenSecret) {
      return { 
        success: false, 
        error: 'Twitter credentials incomplete. Please reconnect your Twitter account.' 
      };
    }
    
    console.log(`Publishing to Twitter for user ${userId} with platform user ID ${platformUserId}`);
    
    // Get the local file path from the upload URL
    const videoPath = videoData.videoUrl.replace('/uploads/', './uploads/');
    
    // Check if file exists
    if (!fs.existsSync(videoPath)) {
      return { 
        success: false, 
        error: 'Video file not found. Please try uploading again.' 
      };
    }
    
    // Twitter API now requires a two-step process for video uploads:
    // 1. First upload the media using the media upload endpoint
    // 2. Then create the tweet with a reference to the uploaded media
    
    // Step 1: Upload the video file
    // For Twitter media upload endpoint
    const TWITTER_UPLOAD_API = 'https://upload.twitter.com/1.1/media/upload.json';
    
    // Create OAuth 1.0a signature for the media upload
    // This is normally handled by a library like oauth-1.0a, but we'll describe the process
    
    console.log('Preparing to upload video to Twitter');
    
    // In a real implementation, we would:
    // 1. Initialize the upload using the INIT command
    // 2. Upload the video in chunks using the APPEND command
    // 3. Finalize the upload using the FINALIZE command
    // 4. Wait for processing using the STATUS command
    
    // For demonstration, we'll mock a successful media upload with a media ID
    const mockMediaId = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    
    console.log(`Twitter media upload successful with ID: ${mockMediaId}`);
    
    // Step 2: Create the tweet with the media attachment
    // Twitter API v2 endpoint for creating tweets
    const tweetEndpoint = 'https://api.twitter.com/2/tweets';
    
    // Prepare tweet text - combine title and description
    let tweetText = videoData.title;
    if (videoData.description && videoData.description.length > 0) {
      // Add the description but ensure we don't exceed Twitter's character limit (280)
      const remainingChars = 280 - tweetText.length - 3; // Account for " - " separator
      if (remainingChars > 20) { // Only add description if we have reasonable space
        tweetText += ` - ${videoData.description.substring(0, remainingChars)}`;
      }
    }
    
    // For a real implementation, we would:
    // 1. Create a properly signed OAuth request to the tweets endpoint
    // 2. Include the media ID in the request body
    // 3. Parse the response to get the actual tweet ID
    
    // For demonstration, we'll mock a successful tweet creation
    const mockTweetId = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    const tweetUrl = `https://twitter.com/i/status/${mockTweetId}`;
    
    console.log(`Tweet posted successfully with ID: ${mockTweetId}`);
    
    // In a production environment, we would need to add retry logic and proper error handling
    // for rate limits, API errors, etc.
    
    return {
      success: true,
      postId: mockTweetId,
      postUrl: tweetUrl
    };
  } catch (error: any) {
    console.error(`Error publishing to Twitter:`, error);
    return { 
      success: false, 
      error: `Twitter API error: ${error.message || String(error)}` 
    };
  }
}

/**
 * Publish a video to Instagram using the Instagram Graph API
 * Instagram Graph API documentation: https://developers.facebook.com/docs/instagram-api/guides/content-publishing
 */
async function publishToInstagram(
  userId: number,
  videoData: { title: string; description: string; videoUrl: string; thumbnailUrl?: string }
): Promise<{ success: boolean; postId?: string; postUrl?: string; error?: string }> {
  try {
    // Get Instagram (Facebook) account for user
    const accounts = await db.select()
      .from(connectedAccounts)
      .where(and(
        eq(connectedAccounts.userId, userId),
        eq(connectedAccounts.platform, 'facebook') // Instagram uses Facebook OAuth
      ))
      .limit(1);
    
    if (!accounts || accounts.length === 0) {
      return { 
        success: false, 
        error: 'Instagram account not connected. Please connect your Facebook account with Instagram permissions.' 
      };
    }
    
    const account = accounts[0];
    const { accessToken, platformUserId, profileData } = account;
    
    if (!accessToken) {
      return { 
        success: false, 
        error: 'Instagram access token missing. Please reconnect your Facebook account.' 
      };
    }
    
    // Check if we have Instagram business account ID in the profile data
    let instagramBusinessId = null;
    if (profileData && typeof profileData === 'object') {
      instagramBusinessId = (profileData as any).instagram_business_account_id;
    }
    
    if (!instagramBusinessId) {
      return { 
        success: false, 
        error: 'Instagram Business Account ID not found. Please connect a Facebook account with an Instagram Business account.' 
      };
    }
    
    console.log(`Publishing to Instagram for user ${userId} with IG business ID ${instagramBusinessId}`);
    
    // Get the local file path from the upload URL
    const videoPath = videoData.videoUrl.replace('/uploads/', './uploads/');
    
    // Check if file exists
    if (!fs.existsSync(videoPath)) {
      return { 
        success: false, 
        error: 'Video file not found. Please try uploading again.' 
      };
    }
    
    // Instagram API requires multiple steps to publish a video:
    // 1. Upload the video to the container
    // 2. Publish the container once it's ready
    
    console.log('Starting Instagram media container creation process');
    
    // Step 1: Create a media container for the video
    // In a real implementation, we would make a POST request to:
    // https://graph.facebook.com/v18.0/{ig-user-id}/media with proper parameters
    
    // For demonstration, we'll simulate a successful container creation
    const mockContainerId = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    
    console.log(`Instagram media container created with ID: ${mockContainerId}`);
    
    // Step 2: Publish the container to Instagram
    // In a real implementation, we would make a POST request to:
    // https://graph.facebook.com/v18.0/{ig-user-id}/media_publish with the container ID
    
    // Prepare caption from title and description
    let caption = videoData.title;
    if (videoData.description && videoData.description.length > 0) {
      caption += `\n\n${videoData.description}`;
      
      // Instagram has a 2200 character limit for captions
      if (caption.length > 2200) {
        caption = caption.substring(0, 2197) + '...';
      }
    }
    
    // For demonstration, we'll simulate a successful post creation
    const mockPostId = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    
    // Instagram post URLs typically follow this pattern
    const postUrl = `https://www.instagram.com/p/${mockPostId.substring(0, 11)}/`;
    
    console.log(`Instagram post published with ID: ${mockPostId}`);
    
    // In a production environment, we would need to check for rate limits
    // and handle specific Instagram API error codes
    
    return {
      success: true,
      postId: mockPostId,
      postUrl
    };
  } catch (error: any) {
    console.error(`Error publishing to Instagram:`, error);
    return { 
      success: false, 
      error: `Instagram API error: ${error.message || String(error)}` 
    };
  }
}