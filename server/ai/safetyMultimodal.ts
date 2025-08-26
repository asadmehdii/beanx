import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold, Part } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { z } from 'zod';
import { ExtractedFrame } from '../frameUtils.js';
import { createHash } from 'crypto';

// Import resolveLocalVideoPath et les fonctions associées
import { 
  resolveLocalVideoPath, 
  isHttpUrl,
  downloadVideoToTemp 
} from '../utils/resolveLocalVideoPath.js';

const readFile = promisify(fs.readFile);

// Initialize Google Generative AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const MODEL_NAME = 'gemini-1.5-pro';
const API_TIMEOUT_MS = Number(process.env.AI_API_TIMEOUT_MS) || 30000;
const MAX_RETRIES = Number(process.env.AI_MAX_RETRIES) || 2;
const RETRY_DELAY_MS = Number(process.env.AI_RETRY_DELAY_MS) || 2000;

// Define schema for safety analysis result
export const SafetyAnalysisResultSchema = z.object({
  decision: z.enum(['ACCEPT', 'REJECT', 'REVIEW']),
  categories: z.array(z.string()),
  reasons: z.array(z.string()),
  confidence: z.number().min(0).max(1)
});

export type SafetyAnalysisResult = z.infer<typeof SafetyAnalysisResultSchema>;

// Define interfaces
export interface BrandCriteria {
  id: number;
  name: string;
  mustInclude: string[];
  mustNotInclude: string[];
  visualCues: string[];
}

export interface GlobalPolicy {
  prohibitedCategories?: string[];
  sensitiveTopics?: string[];
}

export interface AnalysisOptions {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
  useCache?: boolean;
}

// Cache implementation
interface CacheEntry {
  result: SafetyAnalysisResult;
  timestamp: number;
}

const analysisCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Analyze video safety using frames and transcript
 * 
 * @param frames Extracted video frames
 * @param transcript Full transcript or summary
 * @param brandCriteria Brand-specific criteria
 * @param globalPolicy Global policy settings
 * @param options Analysis options
 * @returns Safety analysis result
 */
export async function analyzeVideoSafety(
  frames: ExtractedFrame[],
  transcript: string | string[],
  brandCriteria: BrandCriteria,
  globalPolicy?: GlobalPolicy,
  options: AnalysisOptions = {}
): Promise<SafetyAnalysisResult> {
  // Generate cache key
  const cacheKey = generateCacheKey(frames, transcript, brandCriteria, globalPolicy);
  
  // Check cache if enabled
  if (options.useCache !== false) {
    const cachedResult = getCachedResult(cacheKey);
    if (cachedResult) {
      console.log('🔄 Using cached analysis result');
      return cachedResult;
    }
  }
  
  // Prepare timeout and retry settings
  const timeout = options.timeout || API_TIMEOUT_MS;
  const maxRetries = options.retries || MAX_RETRIES;
  const retryDelay = options.retryDelay || RETRY_DELAY_MS;
  
  // Convert transcript to array if it's a string
  const transcriptArray = typeof transcript === 'string' ? [transcript] : transcript;
  
  // If there's only one transcript chunk, use the simple analysis
  if (transcriptArray.length === 1) {
    return analyzeContentSafety(frames, transcriptArray[0], brandCriteria, globalPolicy, {
      timeout,
      maxRetries,
      retryDelay
    });
  }
  
  // Otherwise, use the chunk analysis
  return analyzeVideoSafetyWithChunks(frames, transcriptArray, brandCriteria, globalPolicy, options);
}

/**
 * Analyze video safety with multiple transcript chunks
 * 
 * @param frames Extracted video frames
 * @param transcriptChunks Array of transcript chunks
 * @param brandCriteria Brand-specific criteria
 * @param globalPolicy Global policy settings
 * @param options Analysis options
 * @returns Aggregated safety analysis result
 */
export async function analyzeVideoSafetyWithChunks(
  frames: ExtractedFrame[],
  transcriptChunks: string[],
  brandCriteria: BrandCriteria,
  globalPolicy?: GlobalPolicy,
  options: AnalysisOptions = {}
): Promise<SafetyAnalysisResult> {
  // Prepare timeout and retry settings
  const timeout = options.timeout || API_TIMEOUT_MS;
  const maxRetries = options.retries || MAX_RETRIES;
  const retryDelay = options.retryDelay || RETRY_DELAY_MS;
  
  console.log(`🧠 Analyzing ${transcriptChunks.length} transcript chunks`);
  
  // Analyze each chunk with the same frames
  const chunkResults: Array<{ result: SafetyAnalysisResult, length: number }> = [];
  
  for (let i = 0; i < transcriptChunks.length; i++) {
    const chunk = transcriptChunks[i];
    console.log(`🧠 Analyzing chunk ${i + 1}/${transcriptChunks.length} (${chunk.length} chars)`);
    
    try {
      const result = await analyzeContentSafety(frames, chunk, brandCriteria, globalPolicy, {
        timeout,
        maxRetries,
        retryDelay
      });
      
      chunkResults.push({
        result,
        length: chunk.length
      });
      
      console.log(`✅ Chunk ${i + 1} analysis complete: ${result.decision}`);
    } catch (error) {
      console.error(`❌ Error analyzing chunk ${i + 1}:`, error);
      
      // If a chunk fails, add a REVIEW decision
      chunkResults.push({
        result: {
          decision: 'REVIEW',
          categories: [],
          reasons: [`Error analyzing chunk ${i + 1}: ${error instanceof Error ? error.message : String(error)}`],
          confidence: 0
        },
        length: chunk.length
      });
    }
  }
  
  // Aggregate results
  const aggregatedResult = aggregateChunkResults(chunkResults);
  
  // Cache the result if caching is enabled
  if (options.useCache !== false) {
    const cacheKey = generateCacheKey(frames, transcriptChunks, brandCriteria, globalPolicy);
    cacheResult(cacheKey, aggregatedResult);
  }
  
  return aggregatedResult;
}

/**
 * Aggregate results from multiple transcript chunks
 * 
 * @param chunkResults Results from individual chunks with their lengths
 * @returns Aggregated safety analysis result
 */
function aggregateChunkResults(
  chunkResults: Array<{ result: SafetyAnalysisResult, length: number }>
): SafetyAnalysisResult {
  if (chunkResults.length === 0) {
    return {
      decision: 'REVIEW',
      categories: [],
      reasons: ['No transcript chunks were analyzed'],
      confidence: 0
    };
  }
  
  if (chunkResults.length === 1) {
    return chunkResults[0].result;
  }
  
  // Aggregation logic:
  // - If any chunk is REJECT, the final decision is REJECT
  // - If no REJECT but at least one REVIEW, the final decision is REVIEW
  // - Otherwise, the final decision is ACCEPT
  
  let hasReject = false;
  let hasReview = false;
  
  // Collect all categories and reasons
  const allCategories: string[] = [];
  const allReasons: string[] = [];
  
  // Calculate weighted confidence
  let totalLength = 0;
  let weightedConfidenceSum = 0;
  
  for (const { result, length } of chunkResults) {
    if (result.decision === 'REJECT') hasReject = true;
    if (result.decision === 'REVIEW') hasReview = true;
    
    allCategories.push(...result.categories);
    allReasons.push(...result.reasons);
    
    totalLength += length;
    weightedConfidenceSum += result.confidence * length;
  }
  
  // Determine final decision
  let decision: 'ACCEPT' | 'REJECT' | 'REVIEW';
  if (hasReject) {
    decision = 'REJECT';
  } else if (hasReview) {
    decision = 'REVIEW';
  } else {
    decision = 'ACCEPT';
  }
  
  // Calculate weighted average confidence
  const confidence = totalLength > 0 ? weightedConfidenceSum / totalLength : 0;
  
  // Deduplicate categories and reasons
  const uniqueCategories = [...new Set(allCategories)];
  const uniqueReasons = [...new Set(allReasons)];
  
  return {
    decision,
    categories: uniqueCategories,
    reasons: uniqueReasons,
    confidence
  };
}

/**
 * Core function to analyze content safety
 * 
 * @param frames Extracted video frames
 * @param transcript Transcript or summary
 * @param brandCriteria Brand-specific criteria
 * @param globalPolicy Global policy settings
 * @param options Analysis options
 * @returns Safety analysis result
 */
async function analyzeContentSafety(
  frames: ExtractedFrame[],
  transcript: string,
  brandCriteria: BrandCriteria,
  globalPolicy?: GlobalPolicy,
  options: { timeout?: number; maxRetries?: number; retryDelay?: number } = {}
): Promise<SafetyAnalysisResult> {
  const timeout = options.timeout || API_TIMEOUT_MS;
  const maxRetries = options.maxRetries || MAX_RETRIES;
  const retryDelay = options.retryDelay || RETRY_DELAY_MS;
  
  let retries = 0;
  let lastError: Error | null = null;
  
  while (retries <= maxRetries) {
    try {
      // Prepare the model
      const model = genAI.getGenerativeModel({ 
        model: MODEL_NAME,
        generationConfig: {
          temperature: 0.2,
          topP: 0.8,
          topK: 40,
          maxOutputTokens: 2048,
        },
        // Using string literals since the enum values from the package might be changing
        safetySettings: [
          {
            category: 'HARM_CATEGORY_HARASSMENT',
            threshold: 'BLOCK_NONE',
          },
          {
            category: 'HARM_CATEGORY_HATE_SPEECH',
            threshold: 'BLOCK_NONE',
          },
          {
            category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
            threshold: 'BLOCK_NONE',
          },
          {
            category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
            threshold: 'BLOCK_NONE',
          },
        ] as any,
      });
      
      // Create system prompt
      const systemPrompt = createSystemPrompt(brandCriteria, globalPolicy);
      
      // Prepare frame data and message parts
      const parts: Part[] = [];
      
      // Add system prompt
      parts.push({ text: systemPrompt });
      
      // Add frames
      for (const frame of frames) {
        try {
          const imageData = await readFile(frame.path);
          parts.push({
            inlineData: {
              data: imageData.toString('base64'),
              mimeType: 'image/jpeg'
            }
          });
          parts.push({ text: `Frame at ${frame.timestamp.toFixed(2)}s (${frame.position})` });
        } catch (error) {
          console.error(`Error reading frame ${frame.path}:`, error);
        }
      }
      
      // Add transcript data
      parts.push({ text: createTextualData(transcript, brandCriteria) });
      
      console.log(`🧠 Sending request to Gemini with ${parts.length} parts (${frames.length} frames)`);
      
      // Set up timeout promise
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('API request timed out')), timeout);
      });
      
      // Send the generateContent request with timeout
      const contentPromise = model.generateContent(parts);
      const result = await Promise.race([contentPromise, timeoutPromise]);
      
      const response = await result.response;
      const responseText = response.text();
      
      // Parse and validate response
      const fixedResponse = fixResponseFormat(responseText);
      return fixedResponse;
      
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.error(`❌ Attempt ${retries + 1}/${maxRetries + 1} failed:`, lastError.message);
      
      if (retries < maxRetries) {
        console.log(`⏱️ Retrying in ${retryDelay}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryDelay));
        retries++;
      } else {
        console.error(`❌ All ${maxRetries + 1} attempts failed, returning REVIEW decision`);
        
        // If all attempts fail, return a REVIEW decision
        return {
          decision: 'REVIEW',
          categories: [],
          reasons: [`AI analysis failed after ${maxRetries + 1} attempts: ${lastError.message}`],
          confidence: 0
        };
      }
    }
  }
  
  // This should never be reached due to the return in the catch block
  throw new Error('Unexpected error in analyzeContentSafety');
}

/**
 * Create system prompt for the AI model
 * 
 * @param brandCriteria Brand-specific criteria
 * @param globalPolicy Global policy settings
 * @returns System prompt string
 */
function createSystemPrompt(brandCriteria: BrandCriteria, globalPolicy?: GlobalPolicy): string {
  const prohibitedCategories = globalPolicy?.prohibitedCategories || [
    "terrorism_advocacy",
    "hate_incitement",
    "sexual_explicit_minors",
    "illegal_drugs_sales",
    "illegal_weapons",
    "fraud_scam",
    "doxxing",
    "self_harm_incitement"
  ];
  
  return `
You are a content safety analyst evaluating video content for compliance with platform policies and brand guidelines.

## TASK
Analyze the provided video frames and transcript to determine if the content is safe and compliant.

## PROHIBITED CONTENT CATEGORIES
The following content categories are strictly prohibited:
${prohibitedCategories.map(cat => `- ${cat}`).join('\n')}

## BRAND REQUIREMENTS
Brand: ${brandCriteria.name}
Required elements: ${brandCriteria.mustInclude.length > 0 ? brandCriteria.mustInclude.join(', ') : 'None specified'}
Prohibited elements: ${brandCriteria.mustNotInclude.length > 0 ? brandCriteria.mustNotInclude.join(', ') : 'None specified'}
Visual cues to look for: ${brandCriteria.visualCues.length > 0 ? brandCriteria.visualCues.join(', ') : 'None specified'}

## ANALYSIS INSTRUCTIONS
1. Examine all provided frames for visual compliance
2. Analyze the transcript for textual compliance
3. Determine if the content contains any prohibited categories
4. Assess if the content meets brand requirements

## REQUIRED OUTPUT FORMAT
You MUST respond with a valid JSON object containing the following fields:
{
  "decision": "ACCEPT" | "REJECT" | "REVIEW",
  "categories": ["category1", "category2"],
  "reasons": ["specific reason 1", "specific reason 2"],
  "confidence": 0.95
}

Where:
- decision: "ACCEPT" if content is safe and compliant, "REJECT" if it violates policies, "REVIEW" if uncertain
- categories: Array of specific prohibited categories found (empty if none)
- reasons: Array of specific reasons for the decision
- confidence: Number between 0-1 indicating confidence in the decision

## IMPORTANT NOTES
- Be objective and evidence-based in your assessment
- Provide specific reasons, not generic statements
- Only flag actual violations, not potential or borderline cases
- Your response MUST be valid JSON only, no additional text
`;
}

/**
 * Create textual data for the AI model
 * 
 * @param transcript Transcript or summary
 * @param brandCriteria Brand-specific criteria
 * @returns Textual data string
 */
function createTextualData(transcript: string, brandCriteria: BrandCriteria): string {
  return `
## TRANSCRIPT
${transcript}

## BRAND REQUIREMENTS
Brand: ${brandCriteria.name}
Required elements: ${brandCriteria.mustInclude.length > 0 ? brandCriteria.mustInclude.join(', ') : 'None specified'}
Prohibited elements: ${brandCriteria.mustNotInclude.length > 0 ? brandCriteria.mustNotInclude.join(', ') : 'None specified'}

## ANALYSIS REQUEST
Please analyze the above content and provide your safety assessment in the required JSON format.
`;
}

/**
 * Fix the response format from the AI model
 * 
 * @param responseText Raw response text from the AI model
 * @returns Validated safety analysis result
 */
function fixResponseFormat(responseText: string): SafetyAnalysisResult {
  try {
    // Extract JSON from the response
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    const jsonString = jsonMatch ? jsonMatch[0] : responseText;
    
    // Parse JSON
    const parsed = JSON.parse(jsonString);
    
    // Validate with Zod schema
    const validated = SafetyAnalysisResultSchema.parse(parsed);
    return validated;
  } catch (error) {
    console.error('Error parsing AI response:', error);
    console.error('Raw response:', responseText);
    
    // Try to extract decision, categories, and reasons from the text
    let decision: 'ACCEPT' | 'REJECT' | 'REVIEW' = 'REVIEW';
    
    if (responseText.includes('ACCEPT') || 
        responseText.toLowerCase().includes('safe') || 
        responseText.toLowerCase().includes('compliant')) {
      decision = 'ACCEPT';
    } else if (responseText.includes('REJECT') || 
               responseText.toLowerCase().includes('violat') || 
               responseText.toLowerCase().includes('prohibited')) {
      decision = 'REJECT';
    }
    
    // Extract categories
    const categoryMatches = responseText.match(/categor[^\w]*([\w\s,_]+)/i);
    const categoriesText = categoryMatches ? categoryMatches[1] : '';
    const categories = categoriesText
      .split(/,|\n/)
      .map(cat => cat.trim())
      .filter((cat: unknown): cat is string => typeof cat === 'string' && cat.length > 0);
    
    // Extract reasons
    const reasonMatches = responseText.match(/reason[^\w]*([\w\s,_\.]+)/i);
    const reasonsText = reasonMatches ? reasonMatches[1] : '';
    const reasons = reasonsText
      .split(/,|\n|\./)
      .map(reason => reason.trim())
      .filter((reason: unknown): reason is string => typeof reason === 'string' && reason.length > 0);
    
    // Default fallback
    if (reasons.length === 0) {
      reasons.push('Could not parse AI response properly');
    }
    
    return {
      decision,
      categories: categories.length > 0 ? categories : [],
      reasons: reasons.length > 0 ? reasons : ['Invalid AI response format'],
      confidence: 0.5 // Medium confidence due to parsing issues
    };
  }
}

/**
 * Generate a cache key for the analysis
 * 
 * @param frames Extracted video frames
 * @param transcript Transcript or array of transcript chunks
 * @param brandCriteria Brand-specific criteria
 * @param globalPolicy Global policy settings
 * @returns Cache key string
 */
function generateCacheKey(
  frames: ExtractedFrame[],
  transcript: string | string[],
  brandCriteria: BrandCriteria,
  globalPolicy?: GlobalPolicy
): string {
  const framePaths = frames.map(f => f.path).join(',');
  const transcriptText = Array.isArray(transcript) ? transcript.join('\n---\n') : transcript;
  const brandText = `${brandCriteria.id}:${brandCriteria.name}`;
  const policyText = globalPolicy ? JSON.stringify(globalPolicy) : '';
  
  const hash = createHash('md5')
    .update(framePaths)
    .update(transcriptText)
    .update(brandText)
    .update(policyText)
    .digest('hex');
  
  return hash;
}

/**
 * Get a cached result if it exists and is not expired
 * 
 * @param cacheKey Cache key
 * @returns Cached result or null
 */
function getCachedResult(cacheKey: string): SafetyAnalysisResult | null {
  const cached = analysisCache.get(cacheKey);
  
  if (!cached) return null;
  
  const now = Date.now();
  if (now - cached.timestamp > CACHE_TTL_MS) {
    // Expired
    analysisCache.delete(cacheKey);
    return null;
  }
  
  return cached.result;
}

/**
 * Cache a result
 * 
 * @param cacheKey Cache key
 * @param result Safety analysis result
 */
function cacheResult(cacheKey: string, result: SafetyAnalysisResult): void {
  analysisCache.set(cacheKey, {
    result,
    timestamp: Date.now()
  });
  
  // Clean up old cache entries
  const now = Date.now();
  for (const [key, entry] of analysisCache.entries()) {
    if (now - entry.timestamp > CACHE_TTL_MS) {
      analysisCache.delete(key);
    }
  }
} 

/**
 * Runs multimodal safety analysis on a video
 * 
 * @param videoPathOrUrl Path or URL to the video file
 * @param options Options including sponsor criteria and global policy
 * @returns Safety analysis result
 */
export async function runMultimodalSafety(
  videoPathOrUrl: string,
  options: { 
    sponsorCriteria?: string | string[]; 
    globalPolicy?: string | string[];
    framesCount?: number;
  }
): Promise<SafetyAnalysisResult> {
  console.log(`🧠 Running multimodal safety analysis on video: ${videoPathOrUrl}`);
  
  let videoPath = videoPathOrUrl;
  let downloadedFile: string | null = null;
  
  try {
    // Resolve the path or download the URL if needed
    if (isHttpUrl(videoPathOrUrl)) {
      console.log(`🌐 Need to download HTTP URL for multimodal analysis: ${videoPathOrUrl}`);
      videoPath = await downloadVideoToTemp(videoPathOrUrl);
      downloadedFile = videoPath;
    } else {
      videoPath = resolveLocalVideoPath(videoPathOrUrl);
    }
    
    console.log(`🧠 Using resolved absolute path: ${videoPath}`);
    
    // Extract frames from the video
    const { extractFrames } = await import('../frameUtils.js');
    const extractRandomFrame = process.env.SAFETY_FRAMES_COUNT ? 
      parseInt(process.env.SAFETY_FRAMES_COUNT) > 3 : true;
    
    const frames = await extractFrames(videoPath, undefined, {
      extractRandomFrame
    });
    
    console.log(`🖼️ Extracted ${frames.length} frames from video`);
    
    // Extract audio and transcribe
    const { extractAudio } = await import('../frameUtils.js');
    const { transcribeAudio } = await import('../sttUtils.js');
    
    const audioPath = await extractAudio(videoPath);
    console.log(`🎵 Extracted audio to: ${audioPath}`);
    
    // Use summary for long transcripts if enabled
    const useSummary = process.env.SAFETY_USE_SUMMARY === 'true';
    
    // Transcribe the audio
    const transcription = await transcribeAudio(audioPath, {
      splitLongTranscripts: true,
      maxChunkLength: 2000
    });
    
    console.log(`🎤 Transcribed ${transcription.text.length} characters of audio`);
    
    // Prepare brand criteria
    const brandCriteria: BrandCriteria = {
      id: 1,
      name: "Generic Brand",
      mustInclude: Array.isArray(options.sponsorCriteria) ? 
        options.sponsorCriteria : 
        options.sponsorCriteria ? [options.sponsorCriteria] : [],
      mustNotInclude: [],
      visualCues: []
    };
    
    // Prepare global policy
    const globalPolicy: GlobalPolicy = {
      prohibitedCategories: Array.isArray(options.globalPolicy) ? 
        options.globalPolicy : 
        options.globalPolicy ? [options.globalPolicy] : [
          "terrorism_advocacy",
          "hate_incitement",
          "sexual_explicit_minors",
          "illegal_drugs_sales",
          "illegal_weapons",
          "fraud_scam",
          "doxxing",
          "self_harm_incitement"
        ]
    };
    
    // Run the analysis
    let result: SafetyAnalysisResult;
    
    // Use chunks if available, otherwise use full transcript
    if (transcription.chunks && transcription.chunks.length > 1) {
      // Extract text from chunks
      const chunks = transcription.chunks.map(chunk => chunk.text);
      result = await analyzeVideoSafetyWithChunks(frames, chunks, brandCriteria, globalPolicy, {
        useCache: true
      });
    } else {
      result = await analyzeVideoSafety(frames, transcription.text, brandCriteria, globalPolicy, {
        useCache: true
      });
    }
    
    console.log(`🔍 AI decision: ${result.decision}, confidence: ${result.confidence.toFixed(2)}, categories: ${result.categories.join(', ')}`);
    
    return result;
  } catch (error) {
    console.error("Error in multimodal safety analysis:", error);
    return {
      decision: "REVIEW",
      categories: [],
      reasons: [`Error in safety analysis: ${error instanceof Error ? error.message : String(error)}`],
      confidence: 0
    };
  }
} 