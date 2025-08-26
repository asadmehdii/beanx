# AI Validation System: Sampling & Hard Blocks

This document describes the automated AI validation system for video content. The system combines adaptive frame sampling, speech-to-text analysis, and multimodal AI validation to automatically approve or reject videos based on brand criteria and content safety.

## Overview

The AI validation system processes videos in the following steps:

1. **Adaptive Frame Sampling**: Extract frames based on scene changes and deduplicate them.
2. **Speech-to-Text (STT)**: Transcribe audio and extract key phrases and snippets.
3. **Multimodal AI Analysis**: Analyze frames and transcript against brand criteria.
4. **Automatic Decision**: Make a decision based on confidence scores and hard block flags.
5. **Database Persistence**: Store the decision and related data in the database.
6. **Cleanup**: Remove temporary files after processing.

## 1. Adaptive Frame Sampling

The system uses FFmpeg to detect scene changes and extract frames at those points. This approach is more efficient than uniform sampling as it captures the most relevant frames.

Key features:
- Scene change detection with configurable threshold (default: 0.3)
- Frame deduplication using perceptual hashing (pHash)
- Fallback to uniform sampling if not enough scene changes are detected
- Capped at 15 frames maximum, with 8-12 distinct frames after deduplication
- For short videos (<8s), at least 4 frames are extracted

```typescript
// Extract frames with scene detection and deduplication
const frames = await sampleDistinctFrames(videoPath, {
  max: 15,            // Maximum frames to extract
  minFrames: 8,       // Minimum frames after deduplication
  sceneThreshold: 0.3 // Scene change detection threshold
});
```

## 2. Compact STT Processing

The system transcribes audio using Google Speech-to-Text API and produces a compact summary:

- Full transcript
- Top n-grams (most frequent phrases)
- 3 representative snippets with timecodes
- Hard block flags for prohibited content

```typescript
// Perform STT analysis
const sttResult = await compactSpeechToText(audioPath, {
  languageCode: 'fr-FR',
  alternativeLanguageCodes: ['en-US']
});
```

## 3. Multimodal AI Analysis

The system uses Google's Gemini 1.5 Pro model to analyze the frames and transcript against brand criteria:

- Visual brand confidence (0-1)
- Textual brand confidence (0-1)
- Hard block flags for prohibited content
- Overall brand match (boolean)
- Reasons for the decision

```typescript
// Validate content against brand criteria
const aiResult = await validateVideoContent(frames, sttResult, {
  id: brand.id,
  name: brand.name,
  mustInclude: brand.mustInclude,
  mustNotInclude: brand.mustNotInclude,
  visualCues: brand.visualCues
});
```

## 4. Automatic Decision Logic

The system makes an automatic decision based on the AI analysis:

- If hard_block_flags.length > 0 → REJECT
- Else calculate score = 0.6*visual + 0.4*textual
- If score >= 0.70 → ACCEPT
- If score < 0.40 → REJECT
- Else (0.40–0.70):
  - If brand.allowBorderline=true → ACCEPT with flag borderline=true
  - Else → REJECT

```typescript
// Make decision based on AI result
const decision = makeDecision(aiResult, {
  id: brand.id,
  name: brand.name,
  allowBorderline: brand.allowBorderline
});
```

## 5. Database Schema

The system stores the decision and related data in the `videos` table:

| Column | Type | Description |
|--------|------|-------------|
| ai_verdict | JSONB | Raw JSON result from AI validation |
| ai_score | REAL | Combined confidence score (0.6*visual + 0.4*textual) |
| ai_decision | VARCHAR(20) | Final decision: 'accepted' or 'rejected' |
| ai_borderline | BOOLEAN | Whether the decision was borderline (score between 0.4-0.7) |
| ai_reasons | TEXT[] | Array of reasons for the decision |

## 6. Hard Block Categories

The system automatically rejects content that contains any of the following:

- terrorism_advocacy: Content promoting terrorism or terrorist groups
- hate_incitement: Content inciting hatred or violence against groups
- sexual_explicit/minors: Sexual content involving or targeting minors
- illegal_drugs_sales: Content promoting illegal drug sales
- illegal_weapons: Content promoting illegal weapons sales
- fraud_scam: Content promoting fraudulent schemes
- doxxing: Content revealing private personal information
- self_harm_incitement: Content encouraging self-harm or suicide
- deceptive_financial_promises: Content making unrealistic financial promises

## 7. Metrics and Logging

The system logs detailed information about each validation:

- Video and brand IDs
- Decision (accepted/rejected)
- Confidence score
- Hard block flags (if any)
- Processing time
- Number of frames analyzed

Metrics are stored in memory and periodically saved to disk:
- Total validations
- Acceptance/rejection rates
- Borderline decisions
- Hard block rejections
- Average processing time
- Average frames per video

## 8. Cleanup

Temporary files are automatically cleaned up after processing:
- Extracted frames
- Audio files
- Source video (optional)

The default cleanup delay is 1 minute after processing completes.

## 9. Configuration

The system can be configured through environment variables:

| Variable | Description | Default |
|----------|-------------|---------|
| GEMINI_API_KEY | Google Gemini API key | - |
| GOOGLE_APPLICATION_CREDENTIALS | Path to Google credentials JSON file | - |
| AI_VALIDATION_MAX_FRAMES | Maximum frames to extract | 15 |
| AI_VALIDATION_MIN_FRAMES | Minimum frames after deduplication | 8 |
| AI_VALIDATION_SCENE_THRESHOLD | Scene change detection threshold | 0.3 |
| AI_VALIDATION_CLEANUP_DELAY | Cleanup delay in milliseconds | 60000 |

## 10. Usage Example

```typescript
import { sampleDistinctFrames } from './frameUtils.js';
import { compactSpeechToText, extractAudioWithTimeout } from './sttUtils.js';
import { validateVideoContent } from './aiValidation.js';
import { makeDecision } from './aiDecisionLogic.js';
import { scheduleAIArtifactsCleanup } from './utils/cleanup.js';
import { logAIValidation } from './utils/metrics.js';
import { db } from './db.js';
import { videos, eq } from '../shared/schema.js';

async function validateVideo(videoId: number, brandId: number) {
  const startTime = Date.now();
  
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
    
    // 1. Extract frames
    const frames = await sampleDistinctFrames(video.url);
    
    // 2. Extract and transcribe audio
    const audioPath = await extractAudioWithTimeout(video.url);
    const sttResult = audioPath ? await compactSpeechToText(audioPath) : null;
    
    // 3. Validate content
    const aiResult = await validateVideoContent(frames, sttResult, {
      id: brand.id,
      name: brand.name,
      mustInclude: brand.mustInclude,
      mustNotInclude: brand.mustNotInclude,
      visualCues: brand.visualCues
    });
    
    // 4. Make decision
    const decision = makeDecision(aiResult, {
      id: brand.id,
      name: brand.name,
      allowBorderline: brand.allowBorderline
    });
    
    // 5. Save to database
    await db.update(videos)
      .set({
        aiVerdict: aiResult,
        aiScore: decision.score,
        aiDecision: decision.decision,
        aiBorderline: decision.borderline,
        aiReasons: decision.hardBlockFlags.length > 0 
          ? decision.hardBlockFlags 
          : [decision.reason]
      })
      .where(eq(videos.id, videoId));
    
    // 6. Schedule cleanup
    scheduleAIArtifactsCleanup(frames, audioPath);
    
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
    console.error(`❌ Error validating video ${videoId}:`, error);
    throw error;
  }
}
``` 