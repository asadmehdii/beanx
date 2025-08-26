import { runMultimodalSafety } from './ai/safetyMultimodal.js';
import { storage } from './storage.js';
import { db } from './db.js';
import { sql } from 'drizzle-orm';
import { 
  resolveLocalVideoPath, 
  isHttpUrl,
  downloadVideoToTemp,
  fileExists 
} from './utils/resolveLocalVideoPath.js';
import fs from 'fs';

/**
 * Validate a video for safety and compliance
 * @param videoId ID of the video to validate
 * @param sponsorId ID of the sponsor to validate against
 * @returns Result of the validation with appropriate response format
 */
export async function validateVideo(
  videoId: number,
  sponsorId: number
): Promise<{ 
  status: 'accepted' | 'rejected' | 'review';
  message: string;
  redirectTo?: string;
  details?: any;
}> {
  try {
    console.log(`🔍 Validating video ${videoId} against sponsor ${sponsorId}`);
    
    // Update status to processing
    await updateVideoAIStatus(videoId, 'processing');
    
    // Get video info
    const video = await storage.getVideoById(videoId);
    if (!video) {
      console.error(`❌ Video ${videoId} not found`);
      await updateVideoAIStatus(videoId, 'error', 'Video not found');
      return { 
        status: 'rejected', 
        message: '❌ Vidéo introuvable' 
      };
    }
    
    // Get sponsor info
    const sponsor = await storage.getSponsorById(sponsorId);
    if (!sponsor) {
      console.error(`❌ Sponsor ${sponsorId} not found`);
      await updateVideoAIStatus(videoId, 'error', 'Sponsor configuration not found');
      return { 
        status: 'rejected', 
        message: '❌ Configuration du sponsor introuvable'
      };
    }
    
    // Get video path - ensure we have a valid URL to analyze
    const videoSrc = video.url || video.processedUrl;
    if (!videoSrc) {
      console.error(`❌ No valid video URL for video ${videoId}`);
      await updateVideoAIStatus(videoId, 'error', 'No valid video URL');
      return { 
        status: 'rejected', 
        message: '❌ URL de vidéo invalide' 
      };
    }
    
    // Resolve the path to an absolute path
    let videoPath;
    let downloadedFile = null;

    try {
      if (isHttpUrl(videoSrc)) {
        console.log(`🌐 Need to download HTTP URL for analysis: ${videoSrc}`);
        videoPath = await downloadVideoToTemp(videoSrc);
        downloadedFile = videoPath;
      } else {
        videoPath = resolveLocalVideoPath(videoSrc);
      }

      // Verify that the file exists
      if (!isHttpUrl(videoPath) && !fs.existsSync(videoPath)) {
        throw new Error(`Video file not found at ${videoPath}`);
      }

      console.log(`🎥 Analyzing video ${videoId} with absolute path: ${videoPath}`);
    } catch (pathError) {
      const errorMessage = pathError instanceof Error ? pathError.message : String(pathError);
      console.error(`❌ Error resolving video path: ${errorMessage}`);
      await updateVideoAIStatus(videoId, 'error', `Path error: ${errorMessage}`);
      return { 
        status: 'review', 
        message: `⚠️ Erreur d'accès au fichier vidéo`,
        details: { error: errorMessage }
      };
    }
    
    // Run the AI analysis with retries
    const maxRetries = 2;
    let retries = 0;
    let lastError: Error | null = null;
    
    while (retries <= maxRetries) {
      try {
        // Run the multimodal safety analysis
        console.log(`🧠 Running AI analysis attempt ${retries + 1}/${maxRetries + 1}`);
        
        const verdict = await runMultimodalSafety(videoPath, {
          sponsorCriteria: sponsor.aiPrompt || '',
          globalPolicy: 'global safety policy'
        });
        
        // Convert AI decision to status
        const aiStatus = verdict.decision.toLowerCase() as 'accept' | 'reject' | 'review';
        const reason = verdict.reasons.join(', ') || verdict.decision;
        
        // Store results in database
        await updateVideoAIResults(videoId, {
          status: aiStatus === 'accept' ? 'accepted' : aiStatus === 'reject' ? 'rejected' : 'review',
          reason,
          decision: verdict.decision,
          confidence: verdict.confidence,
          categories: verdict.categories,
          reasons: verdict.reasons,
          verdict
        });
        
        // Update video status based on AI decision
        let videoStatus: string;
        switch (aiStatus) {
          case 'accept':
            videoStatus = 'ready';
            await updateVideoStatus(videoId, videoStatus);
            console.log(`✅ Video ${videoId} validation complete: ACCEPTED (${reason})`);
            return {
              status: 'accepted',
              message: '✅ Vidéo acceptée',
              redirectTo: `/publish?videoId=${videoId}`,
              details: verdict
            };
            
          case 'reject':
            videoStatus = 'rejected';
            await updateVideoStatus(videoId, videoStatus);
            console.log(`❌ Video ${videoId} validation complete: REJECTED (${reason})`);
            return {
              status: 'rejected',
              message: '❌ Vidéo rejetée',
              details: verdict
            };
            
          default: // 'review' or any other case
            videoStatus = 'review';
            await updateVideoStatus(videoId, videoStatus);
            console.log(`⚠️ Video ${videoId} validation complete: REVIEW (${reason})`);
            return {
              status: 'review',
              message: '⚠️ Vidéo en révision manuelle',
              details: verdict
            };
        }
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        console.error(`❌ Attempt ${retries + 1}/${maxRetries + 1} failed:`, lastError.message);
        
        if (retries < maxRetries) {
          const retryDelay = 2000; // 2 seconds
          console.log(`⏱️ Retrying in ${retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
          retries++;
        } else {
          console.error(`❌ All ${maxRetries + 1} attempts failed`);
          break;
        }
      }
    }
    
    // If all attempts failed, return review decision and update DB
    const errorMessage = lastError ? lastError.message : 'Unknown error';
    await updateVideoAIStatus(videoId, 'error', `Error: ${errorMessage}`);
    await updateVideoStatus(videoId, 'review');
    
    console.log(`✅ Video ${videoId} validation complete: review (AI analysis failed after ${maxRetries + 1} attempts: ${errorMessage})`);
    
    return {
      status: 'review',
      message: '⚠️ Vidéo en révision manuelle',
      details: {
        error: errorMessage
      }
    };
  } catch (error) {
    console.error(`❌ Error validating video ${videoId}:`, error);
    
    // Update video status to error
    const errorMessage = error instanceof Error ? error.message : String(error);
    await updateVideoAIStatus(videoId, 'error', `Error: ${errorMessage}`);
    await updateVideoStatus(videoId, 'review');
    
    return {
      status: 'review',
      message: '⚠️ Erreur lors de l\'analyse. Vidéo en révision manuelle.',
      details: {
        error: errorMessage
      }
    };
  }
}

/**
 * Update the video status
 * @param videoId ID of the video to update
 * @param status New status
 */
async function updateVideoStatus(
  videoId: number, 
  status: string
): Promise<void> {
  try {
    console.log(`🔄 Updating video ${videoId} status to ${status}`);
    
    await db.execute(sql`
      UPDATE videos
      SET status = ${status}
      WHERE id = ${videoId}
    `);
    
    console.log(`✅ Updated video ${videoId} status to ${status}`);
  } catch (error) {
    console.error(`❌ Error updating video ${videoId} status:`, error);
    throw error;
  }
}

/**
 * Update the AI status of a video
 * @param videoId ID of the video to update
 * @param status New status
 * @param reason Reason for the status change
 */
async function updateVideoAIStatus(
  videoId: number, 
  status: 'pending' | 'processing' | 'accepted' | 'rejected' | 'error' | 'review',
  reason?: string
): Promise<void> {
  try {
    console.log(`🔄 Updating video ${videoId} AI status to ${status}${reason ? ` (${reason})` : ''}`);
    
    await db.execute(sql`
      UPDATE videos
      SET ai_analysis_status = ${status},
          ai_analysis_reason = ${reason || null}
      WHERE id = ${videoId}
    `);
    
    console.log(`✅ Updated video ${videoId} AI status`);
  } catch (error) {
    console.error(`❌ Error updating video ${videoId} AI status:`, error);
    throw error;
  }
}

/**
 * Store the results of AI analysis in the database
 * @param videoId ID of the video to update
 * @param results Analysis results
 */
async function updateVideoAIResults(
  videoId: number,
  results: {
    status: 'accepted' | 'rejected' | 'review';
    reason: string;
    decision: string;
    confidence: number;
    categories: string[];
    reasons: string[];
    verdict: any;
  }
): Promise<void> {
  try {
    console.log(`📊 Storing AI results for video ${videoId}`);
    
    // Convert array to PostgreSQL array
    const pgReasons = `{${results.reasons.map(r => `"${r.replace(/"/g, '\\"')}"`).join(',')}}`;
    const pgCategories = `{${results.categories.map(c => `"${c.replace(/"/g, '\\"')}"`).join(',')}}`;
    
    await db.execute(sql`
      UPDATE videos
      SET ai_analysis_status = ${results.status},
          ai_analysis_reason = ${results.reason},
          ai_decision = ${results.decision},
          ai_verdict = ${JSON.stringify(results.verdict)},
          ai_reasons = ${pgReasons}::TEXT[],
          safety_confidence = ${results.confidence}
      WHERE id = ${videoId}
    `);
    
    console.log(`✅ Stored AI results for video ${videoId}`);
  } catch (error) {
    console.error(`❌ Error storing AI results for video ${videoId}:`, error);
    throw error;
  }
} 