import { extractFrames, ExtractedFrame } from './frameUtils.js';
import { compactSpeechToText, CompactSTTResult } from './sttUtils.js';
import { validateVideoContent, AIValidationResult, BrandCriteria } from './aiValidation.js';
import { makeDecision, AIDecision, BrandDecisionConfig } from './aiDecisionLogic.js';
import { scheduleArtifactCleanup } from './utils/cleanup.js';
import { logAIValidation, logAIValidationError } from './utils/metrics.js';
import { db } from './db.js';
import { videos, brands } from '../shared/schema.js';
import { eq } from 'drizzle-orm';

// Initialize periodic cleanup - removed for now

// Environment variables with defaults
const MAX_FRAMES = Number(process.env.AI_VALIDATION_MAX_FRAMES) || 15;
const MIN_FRAMES = Number(process.env.AI_VALIDATION_MIN_FRAMES) || 8;
const SCENE_THRESHOLD = Number(process.env.AI_VALIDATION_SCENE_THRESHOLD) || 0.3;
const CLEANUP_DELAY = Number(process.env.AI_VALIDATION_CLEANUP_DELAY) || 60000;

/**
 * Validate a video against brand criteria
 * 
 * @param videoId Video ID
 * @param brandId Brand ID
 * @returns Validation result
 */
export async function validateVideo(videoId: number, brandId: number): Promise<{
  videoId: number;
  brandId: number;
  decision: 'accepted' | 'rejected';
  score: number;
  borderline: boolean;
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
    const brandCriteria: BrandCriteria = {
      id: brand.id,
      name: brand.name,
      mustInclude: brand.mustInclude as string[] || [],
      mustNotInclude: brand.mustNotInclude as string[] || [],
      visualCues: brand.visualCues as string[] || []
    };
    
    // 1. Extract frames
    console.log(`🎬 Extracting frames for video ${videoId}...`);
    frames = await extractFrames(video.url, undefined, {
      count: MAX_FRAMES
    });
    console.log(`✅ Extracted ${frames.length} distinct frames`);
    
    // 2. Extract and transcribe audio
    console.log(`🎤 Transcribing audio for video ${videoId}...`);
    let sttResult: CompactSTTResult | null = null;
    
    try {
      console.log(`🎤 Transcribing audio...`);
      sttResult = await compactSpeechToText(video.url);
      if (sttResult) {
        console.log(`✅ Transcription complete: ${sttResult.topNGrams.length} n-grams, ${sttResult.snippets.length} snippets`);
        if (sttResult.hardBlockFlags.length > 0) {
          console.log(`⚠️ Hard block flags detected in audio: ${sttResult.hardBlockFlags.join(', ')}`);
        }
      } else {
        console.log(`⚠️ No transcription available`);
      }
    } catch (error) {
      console.log(`⚠️ Failed to transcribe audio: ${error}`);
    }
    
    // 3. Validate content
    console.log(`🧠 Validating content against brand criteria...`);
    const aiResult = await validateVideoContent(frames, sttResult, brandCriteria);
    console.log(`✅ AI validation complete: visual=${aiResult.visual_brand_confidence.toFixed(2)}, textual=${aiResult.textual_brand_confidence.toFixed(2)}`);
    
    // 4. Make decision
    const brandConfig: BrandDecisionConfig = {
      id: brand.id,
      name: brand.name,
      allowBorderline: brand.allowBorderline as boolean || false
    };
    
    const decision = makeDecision(aiResult, brandConfig);
    console.log(`✅ Decision: ${decision.decision.toUpperCase()}, score=${decision.score.toFixed(2)}, borderline=${decision.borderline}`);
    
    // 5. Save to database
    console.log(`💾 Saving decision to database...`);
    await db.update(videos)
      .set({
        aiVerdict: aiResult as any,
        aiScore: decision.score,
        aiDecision: decision.decision,
        aiBorderline: decision.borderline,
        aiReasons: decision.hardBlockFlags.length > 0 
          ? decision.hardBlockFlags 
          : [decision.reason]
      })
      .where(eq(videos.id, videoId));
    console.log(`✅ Decision saved to database`);
    
    // 6. Schedule cleanup
    const filesToCleanup = [
      ...frames.map(f => f.path),
      audioPath
    ].filter(Boolean);
    
    if (filesToCleanup.length > 0) {
      scheduleArtifactCleanup(filesToCleanup, `video-validation-${videoId}`, CLEANUP_DELAY);
    }
    
    // 7. Log validation
    const processingTimeMs = Date.now() - startTime;
    logAIValidation(videoId, brandId, decision, {
      processingTimeMs,
      framesCount: frames.length,
      hasAudio: !!audioPath,
      hardBlockCount: decision.hardBlockFlags.length
    });
    
    return {
      videoId,
      brandId,
      decision: decision.decision,
      score: decision.score,
      borderline: decision.borderline,
      reasons: decision.hardBlockFlags.length > 0 
        ? decision.hardBlockFlags 
        : [decision.reason]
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
      scheduleArtifactCleanup(filesToCleanup, `video-validation-error-${videoId}`);
    }
    
    // Log error for metrics
    logAIValidationError(videoId, brandId, error as Error);
    
    // Update database with error
    try {
      await db.update(videos)
        .set({
          aiDecision: 'rejected',
          aiScore: 0,
          aiBorderline: false,
          aiReasons: [`Error during validation: ${errorMessage}`]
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
      await validateVideo(video.id, brandId);
      processedCount++;
      console.log(`✅ Video ${video.id} revalidated (${processedCount}/${brandVideos.length})`);
    } catch (error) {
      console.error(`❌ Failed to revalidate video ${video.id}:`, error);
    }
  }
  
  console.log(`✅ Revalidation complete: ${processedCount}/${brandVideos.length} videos processed`);
  return processedCount;
} 