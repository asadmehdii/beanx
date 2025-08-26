import { extractFrames, ExtractedFrame } from './frameUtils.js';
import { transcribeAudio } from './sttUtils.js';
import { analyzeVideoSafetyWithChunks, SafetyAnalysisResult } from './ai/safetyMultimodal.js';
import { scheduleArtifactCleanup } from './utils/cleanup.js';
import { db } from './db.js';
import { videos, brands } from '../shared/schema.js';
import { eq } from 'drizzle-orm';

// Environment variables with defaults
const MAX_TRANSCRIPT_CHUNK_SIZE = Number(process.env.AI_MAX_TRANSCRIPT_CHUNK_SIZE) || 2000;
const LONG_VIDEO_THRESHOLD = Number(process.env.AI_LONG_VIDEO_THRESHOLD) || 60; // seconds
const CLEANUP_DELAY = Number(process.env.AI_VALIDATION_CLEANUP_DELAY) || 60000; // milliseconds

/**
 * Validate a video's safety against brand criteria
 * 
 * @param videoId Video ID
 * @param brandId Brand ID
 * @returns Validation result
 */
export async function validateVideoSafety(videoId: number, brandId: number): Promise<{
  videoId: number;
  brandId: number;
  decision: 'ACCEPT' | 'REJECT' | 'REVIEW';
  confidence: number;
  categories: string[];
  reasons: string[];
}> {
  const startTime = Date.now();
  let frames: ExtractedFrame[] = [];
  let audioPath: string | null = null;
  
  try {
    // Get video path
    const video = await db.query.videos.findFirst({
      where: eq(videos.id, videoId)
    });
    
    if (!video) throw new Error(`Video not found: ${videoId}`);
    
    // Get brand criteria
    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, brandId)
    });
    
    if (!brand) throw new Error(`Brand not found: ${brandId}`);
    
    // Prepare brand criteria
    const brandCriteria = {
      id: brand.id,
      name: brand.name,
      mustInclude: brand.mustInclude as string[] || [],
      mustNotInclude: brand.mustNotInclude as string[] || [],
      visualCues: brand.visualCues as string[] || []
    };
    
    // 1. Extract fixed frames (5%, 50%, 95%)
    console.log(`🎬 Extracting frames for video ${videoId}...`);
    frames = await extractFrames(video.url, undefined, {
      count: 3,
      extractRandomFrame: true
    });
    console.log(`✅ Extracted ${frames.length} frames`);
    
    // 2. Extract and transcribe audio
    console.log(`🎤 Transcribing audio for video ${videoId}...`);
    let transcript: string | null = null;
    let transcriptChunks: string[] = [];
    
    try {
      console.log(`🎤 Transcribing audio...`);
      const sttResult = await transcribeAudio(video.url);
      
      if (sttResult && sttResult.text) {
        transcript = sttResult.text;
        console.log(`✅ Transcription complete: ${transcript.length} characters`);
        
        // Split transcript into chunks if needed
        if (transcript.length > MAX_TRANSCRIPT_CHUNK_SIZE) {
          transcriptChunks = [transcript]; // Simple split for now
          console.log(`✅ Using full transcript as single chunk`);
        } else {
          transcriptChunks = [transcript];
        }
      } else {
        console.log(`⚠️ No transcription available`);
      }
    } catch (error) {
      console.log(`⚠️ Failed to transcribe audio: ${error}`);
    }
    
         // 3. Validate content
     console.log(`🧠 Validating content against brand criteria...`);
     const aiResult = await analyzeVideoSafetyWithChunks(
       frames, 
       transcriptChunks.length > 0 ? transcriptChunks : [], 
       brandCriteria
     );
    
    console.log(`✅ AI validation complete: decision=${aiResult.decision}, confidence=${aiResult.confidence.toFixed(2)}`);
    
    // 4. Save to database
    console.log(`💾 Saving decision to database...`);
    
    // Update video status based on decision
    const newStatus = aiResult.decision === 'ACCEPT' 
      ? 'ready'  // Continue to overlay/publish
      : aiResult.decision.toLowerCase();  // 'rejected' or 'review'
    
    await db.update(videos)
      .set({
        ai_verdict: aiResult as any,
        safety_confidence: aiResult.confidence,
        status: newStatus as any
      })
      .where(eq(videos.id, videoId));
      
    console.log(`✅ Decision saved to database: ${newStatus}`);
    
    // 5. Schedule cleanup
    const filesToCleanup = [
      ...frames.map(f => f.path),
      audioPath
    ].filter(Boolean);
    
    if (filesToCleanup.length > 0) {
      scheduleArtifactCleanup(filesToCleanup, `video-safety-${videoId}`, CLEANUP_DELAY);
    }
    
    // 6. Log metrics
    const processingTimeMs = Date.now() - startTime;
    console.log(`📊 Processing time: ${processingTimeMs}ms`);
    console.log(`📊 Frames: ${frames.length}`);
    console.log(`📊 Transcript chunks: ${transcriptChunks.length}`);
    console.log(`📊 Transcript length: ${transcript?.length || 0} characters`);
    
    return {
      videoId,
      brandId,
      decision: aiResult.decision,
      confidence: aiResult.confidence,
      categories: aiResult.categories,
      reasons: aiResult.reasons
    };
  } catch (error) {
    // Log error
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`❌ Error validating video ${videoId}:`, errorMessage);
    
    // Clean up any artifacts
    const filesToCleanup = [
      ...frames.map(f => f.path),
      audioPath
    ].filter(Boolean);
    
    if (filesToCleanup.length > 0) {
      scheduleArtifactCleanup(filesToCleanup, `video-safety-error-${videoId}`);
    }
    
    // Update database with error
    try {
      await db.update(videos)
        .set({
          status: 'review' as any,
          ai_verdict: {
            decision: 'REVIEW',
            categories: [],
            reasons: [`Error during validation: ${errorMessage}`],
            confidence: 0
          } as any
        })
        .where(eq(videos.id, videoId));
    } catch (dbError) {
      console.error(`❌ Failed to update database with error:`, dbError);
    }
    
    throw error;
  }
}

/**
 * Revalidate all videos for a specific brand
 * 
 * @param brandId Brand ID
 * @returns Number of videos processed
 */
export async function revalidateAllVideosForBrand(brandId: number): Promise<number> {
  console.log(`🔄 Revalidating all videos for brand ${brandId}...`);
  
  // Get all videos for this brand
  const brandVideos = await db.query.videos.findMany({
    where: eq(videos.brandId, brandId)
  });
  
  console.log(`📊 Found ${brandVideos.length} videos for brand ${brandId}`);
  
  // Process videos sequentially to avoid overloading the system
  let processedCount = 0;
  
  for (const video of brandVideos) {
    try {
      console.log(`🔄 Revalidating video ${video.id}...`);
      await validateVideoSafety(video.id, brandId);
      processedCount++;
      console.log(`✅ Video ${video.id} revalidated (${processedCount}/${brandVideos.length})`);
    } catch (error) {
      console.error(`❌ Failed to revalidate video ${video.id}:`, error);
    }
  }
  
  console.log(`✅ Revalidation complete: ${processedCount}/${brandVideos.length} videos processed`);
  return processedCount;
} 