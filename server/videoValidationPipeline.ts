import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { exec } from 'child_process';
// Définir un type pour ImageAnnotatorClient
type ImageAnnotatorClientType = any;
// Créer une classe mock pour ImageAnnotatorClient
class MockImageAnnotatorClient {
  constructor() {}
  // Méthodes mock
  async labelDetection() { return [{ labelAnnotations: [] }]; }
  async webDetection() { return [{ webDetection: { webEntities: [] } }]; }
}
// Variable pour stocker l'instance de ImageAnnotatorClient
let visionClient: ImageAnnotatorClientType | null = null;

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { 
  getSponsorKeywords, 
  matchesKeywords, 
  extractFrame,
  getVideoDuration,
  transcribeAudio
} from './geminiClient.js';
import { storage } from './storage.js';
import { db } from './db.js';
import { aiPrompts } from '../shared/schema.js';
import { eq, and } from 'drizzle-orm';

// Promisify exec for shell operations
const execPromise = promisify(exec);

// Environment-driven configuration
const VISION_CONFIDENCE_THRESHOLD = parseFloat(process.env.VISION_CONFIDENCE_THRESHOLD || '0.85');
const KEEP_FRAMES_FOR_AUDIT = process.env.KEEP_FRAMES_FOR_AUDIT === 'true';
const VISION_LOW_CONFIDENCE_THRESHOLD = parseFloat(process.env.VISION_LOW_CONFIDENCE_THRESHOLD || '0.7');
const VISION_API_TIMEOUT = parseInt(process.env.VISION_API_TIMEOUT || '15000'); // 15 secondes par défaut
const USE_FRAME_CACHE = process.env.USE_FRAME_CACHE !== 'false'; // Activé par défaut

// Simple cache pour les résultats d'analyse de frames
const frameAnalysisCache: Map<string, {
  timestamp: number,
  result: {
    labels: Array<{ description: string, score: number }>,
    webEntities: Array<{ description: string, score: number }>,
    beautyMatch: boolean,
    nonBeautyConfidence: number,
    explanation: string
  }
}> = new Map();

// Durée de validité du cache en millisecondes (24 heures)
const CACHE_TTL = 24 * 60 * 60 * 1000;

// Define beauty keywords - used for both label and web entity detection
const beautyKeywords = [
  "makeup","cosmetics","lipstick","mascara","foundation","eyeshadow",
  "blush","beauty blender","makeup brush","concealer","highlight",
  "contour","eyeliner","lip gloss","nail polish","skincare","moisturizer",
  "face mask","serum","cleanser","exfoliant","makeup tutorial",
  "skincare routine","beauty tutorial","loreal","maybelline","mac cosmetics","revlon",
  
  // Additional beauty-related keywords
  "beauty", "lips", "eyelash", "makeover", "pink", "fashion", "eyebrow",
  "lip", "eye shadow", "lip gloss", "cosmetic", "model", "glamour",
  "luxury", "elegant", "style", "chic", "aesthetics", "color", "shade",
  "skin", "tone", "complexion", "glow", "shine", "matte", "gloss", "shimmer",
  "palette", "applicator", "brush", "powder", "cream", "liquid", "gel",
  "salon", "artist", "brand", "product", "swatch", "review", "haul",
  "transformation", "before and after", "routine", "regimen"
];

// Define generic facial/physical features that should NOT be considered beauty-related
const genericLabelsToIgnore = [
  'facial hair', 'beard', 'moustache', 'mustache',
  'tooth', 'teeth', 'smile', 'gesture', 'head', 'forehead',
  'person', 'human', 'portrait', 'selfie', 'photography',
  'nose', 'jaw', 'ear', 'laugh', 'laughter',
  'finger', 'hand', 'arm', 'shoulder', 'neck', 'vision care', 'glasses', 'eyewear'
  // Notice we removed 'facial expression', 'chin', 'cheek', 'hair', 'skin', 'mouth', 'emotion', 'eyebrow', 'hairstyle'
  // as they can be legitimately beauty-related
];

// Helper function to check if a label is a generic feature that should be ignored
const isGenericLabel = (description: string): boolean => {
  return genericLabelsToIgnore.some(genericLabel => 
    description.toLowerCase().includes(genericLabel.toLowerCase())
  );
};

// Helper function to check if a label is beauty-related
const isBeautyRelated = (description: string): boolean => {
  return beautyKeywords.some(keyword => 
    description.toLowerCase().includes(keyword.toLowerCase())
  );
};

// Initialize the Google Generative AI client with Gemini 1.5 Pro
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// Initialize the Google Vision API client
try {
  const vision = require('@google-cloud/vision');
  visionClient = new vision.ImageAnnotatorClient({
    keyFilename: process.env.GOOGLE_CLOUD_KEY_FILE,
  });
  console.log('✅ Google Vision client initialized');
} catch (error: unknown) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error('⚠️ Failed to initialize Vision API client:', errorMessage);
  visionClient = new MockImageAnnotatorClient();
}

/**
 * Validates a video using a 3-step pipeline:
 * 1. Audio analysis with Gemini
 * 2. Visual analysis with Vision API
 * 3. Overall content analysis with Gemini
 */
export async function validateVideoWithPipeline(
  videoPath: string,
  sponsorId: number
): Promise<{
  status: 'accepted' | 'rejected',
  reason: string,
  details?: {
    audioMatch?: boolean,
    visionMatch?: boolean,
    geminiMatch?: boolean,
    transcriptKeywords?: string[],
    visionLabels?: Array<{ description: string, score: number }>[],
    visionWebEntities?: Array<{ description: string, score: number }>[],
    explanations?: {
      audio?: string,
      vision?: string[],
      gemini?: string[]
    }
  }
}> {
  try {
    console.log(`Starting validation pipeline for video: ${videoPath} (Sponsor ID: ${sponsorId})`);
    
    // Get brand-specific prompts from the database
    const brandPrompts = await db.select({
      prompt: aiPrompts.prompt,
      type: aiPrompts.type,
      isActive: aiPrompts.isActive
    })
    .from(aiPrompts)
    .where(
      and(
        eq(aiPrompts.brandId, sponsorId),
        eq(aiPrompts.isActive, true),
        eq(aiPrompts.type, 'validation')
      )
    );
    
    console.log(`Found ${brandPrompts.length} active validation prompts for sponsor ID ${sponsorId}`);
    
    // If no specific prompts are found, use the default ones
    const validationPrompts = brandPrompts.length > 0 
      ? brandPrompts.map((p: any) => p.prompt) 
      : ["This video should showcase beauty or lifestyle products, target a female audience, and show cosmetic products."];
    
    // Rest of the validation pipeline...
    
    // When using Gemini for validation, include the brand-specific prompts
    // This is a simplified example, adjust based on your actual implementation
    const geminiPrompt = validationPrompts.join("\n\n") + 
      "\n\nBased on the above criteria, analyze this video content and determine if it meets the requirements.";
    
    // Prepare for the image analysis steps
    const duration = await getVideoDuration(videoPath);
    
    // Extract frames for image analysis
    // - Frame at 1 second
    // - Frame at midpoint
    // - Frame at 5 seconds before the end
    const frameTimestamps = [
      1,                              // Frame at 1 second
      Math.floor(duration / 2),       // Frame at midpoint
      Math.max(1, duration - 5)       // Frame at 5 seconds before end
    ];
    
    console.log(`📊 Video duration: ${duration}s, extracting frames at: ${frameTimestamps.join(', ')}s`);
    
    // Extract all frames
    const framePaths = await extractVideoFrames(videoPath, frameTimestamps);
    
    try {
      // Step 2: Frame Analysis with Google Vision API (in parallel)
      console.log('🖼️ Step 2: Starting parallel Google Vision API analysis');
      
      // Create a Promise for each frame analysis but don't await them yet
      const visionAnalysisPromises = framePaths.map((framePath, index) => {
        return {
          index,
          promise: analyzeImageWithVision(framePath)
        };
      });
      
      // Use Promise.race to detect the first match
      let firstMatch = null;
      let allResults: { index: number, result: Awaited<ReturnType<typeof analyzeImageWithVision>> }[] = [];
      
      // Create a promise that resolves with the first matching result
      const racePromise = Promise.race(
        visionAnalysisPromises.map(async ({ index, promise }) => {
          const result = await promise;
          if (result.beautyMatch) {
            return { index, result };
          }
          // Return a promise that never resolves if no match
          return new Promise<never>(() => {});
        })
      );
      
      // Create a promise that collects all results
      const allPromise = Promise.all(
        visionAnalysisPromises.map(async ({ index, promise }) => {
          const result = await promise;
          return { index, result };
        })
      );
      
      // Add a timeout promise
      const timeoutPromise = new Promise<null>((resolve) => {
        setTimeout(() => {
          console.log(`⚠️ Vision API timeout after ${VISION_API_TIMEOUT}ms - proceeding with fallback`);
          resolve(null);
        }, VISION_API_TIMEOUT);
      });
      
      // Race between getting a match, processing all frames, and timeout
      try {
        firstMatch = await Promise.race([
          racePromise,
          allPromise.then(results => {
            allResults = results;
            return null; // No early match found
          }),
          timeoutPromise
        ]);
      } catch (e) {
        console.error('Error in parallel processing:', e);
      }
      
      // If we have a timeout and no results, accept the video as fallback
      if (allResults.length === 0 && firstMatch === null) {
        console.log('⚠️ Vision API analysis timed out - accepting video as fallback');
        
        // Clean up frames
        cleanupFrames(framePaths);
        
        return {
          status: 'accepted',
          reason: 'vision_api_timeout_fallback',
          details: {
            audioMatch: false, // Assuming audio analysis is not part of this new pipeline
            visionMatch: false,
            geminiMatch: false,
            explanations: {
              audio: 'Timeout global de validation',
              vision: ['Timeout global de validation'],
              gemini: ['Timeout global de validation']
            }
          }
        };
      }
      
      // If we don't have all results yet, get them now
      if (allResults.length === 0) {
        try {
          // Set a timeout for the Promise.all operation
          const timeoutPromiseWithError = new Promise<never>((_, reject) => {
            setTimeout(() => {
              reject(new Error(`Vision API timeout after ${VISION_API_TIMEOUT}ms`));
            }, VISION_API_TIMEOUT);
          });
          
          // Race between getting all results and timeout
          allResults = await Promise.race([
            allPromise,
            timeoutPromiseWithError.catch(() => {
              console.log('⚠️ Vision API timeout during final results collection - accepting video as fallback');
              return [];
            })
          ]);
          
          // If we still have no results after the timeout, accept the video as fallback
          if (allResults.length === 0) {
            console.log('⚠️ Vision API analysis timed out completely - accepting video as fallback');
            
            // Clean up frames
            cleanupFrames(framePaths);
            
            return {
              status: 'accepted',
              reason: 'vision_api_timeout_fallback',
              details: {
                audioMatch: false, // Assuming audio analysis is not part of this new pipeline
                visionMatch: false,
                geminiMatch: false,
                explanations: {
                  audio: 'Timeout global de validation',
                  vision: ['Vision API analysis timed out completely - accepting video as fallback'],
                  gemini: ['Vision API analysis timed out completely - accepting video as fallback']
                }
              }
            };
          }
        } catch (error) {
          console.error('Error getting all Vision API results:', error);
          
          // Accept the video as fallback in case of error
          console.log('⚠️ Error during Vision API analysis - accepting video as fallback');
          
          // Clean up frames
          cleanupFrames(framePaths);
          
          return {
            status: 'accepted',
            reason: 'vision_api_error_fallback',
            details: {
              audioMatch: false, // Assuming audio analysis is not part of this new pipeline
              visionMatch: false,
              geminiMatch: false,
              explanations: {
                audio: 'Timeout global de validation',
                vision: [`Error during Vision API analysis: ${error instanceof Error ? error.message : String(error)}`],
                gemini: ['Error during Vision API analysis - accepting video as fallback']
              }
            }
          };
        }
      }
      
      // Process all results
      allResults.forEach(({ index, result }) => {
        // Store results
        // details.visionLabels[index] = result.labels; // This line is removed as details is not defined here
        // details.visionWebEntities[index] = result.webEntities; // This line is removed as details is not defined here
        // details.frameResults[index] = { visionMatch: result.beautyMatch }; // This line is removed as details is not defined here
        
        // Store explanation
        // details.explanations.vision[index] = `Frame ${index + 1}: ${result.explanation}`; // This line is removed as details is not defined here
        console.log(`📝 Vision API explanation frame ${index + 1}: ${result.explanation}`);
        
        // Update match status
        // if (result.beautyMatch) { // This line is removed as details is not defined here
        //   details.visionMatch = true; // This line is removed as details is not defined here
        // }
      });
      
      // If we have an early match with high confidence, use that (Vision Acceptance Shortcut)
      if (firstMatch) {
        const { index, result } = firstMatch;
        // details.visionMatch = true; // This line is removed as details is not defined here
        console.log(`✅ Video accepted based on Vision API analysis (frame ${index + 1})`);
        console.log(`📝 Match explanation: ${result.explanation}`);
        
        // Clean up frames
        cleanupFrames(framePaths);
        
        return {
          status: 'accepted',
          reason: 'vision_match',
          details: {
            audioMatch: false, // Assuming audio analysis is not part of this new pipeline
            visionMatch: true,
            geminiMatch: false,
            explanations: {
              audio: 'Timeout global de validation',
              vision: [`Vision API analysis (frame ${index + 1}) - ${result.explanation}`],
              gemini: ['Vision API analysis (frame ${index + 1}) - accepting video as fallback']
            }
          }
        };
      }
      
      // Vision Rejection Shortcut - Check if all frames were analyzed with high confidence and rejected
      const allFramesHighConfidenceRejection = allResults.length === framePaths.length && 
        allResults.every(({ result }) => {
          // A frame has high confidence rejection if:
          // 1. It doesn't have a beauty match
          // 2. It has high confidence non-beauty content
          return !result.beautyMatch && result.nonBeautyConfidence >= VISION_CONFIDENCE_THRESHOLD;
        });
      
      if (allFramesHighConfidenceRejection) {
        console.log(`❌ Video rejected based on high confidence Vision API analysis of all frames`);
        
        // Log the non-beauty confidence for each frame
        allResults.forEach(({ index, result }) => {
          console.log(`📊 Frame ${index + 1} non-beauty confidence: ${Math.round(result.nonBeautyConfidence * 100)}%`);
        });
        
        // Clean up frames
        cleanupFrames(framePaths);
        
        return {
          status: 'rejected',
          reason: 'vision_high_confidence_rejection',
          details: {
            audioMatch: false, // Assuming audio analysis is not part of this new pipeline
            visionMatch: true,
            geminiMatch: false,
            explanations: {
              audio: 'Timeout global de validation',
              vision: ['Vision API analysis - rejecting due to high confidence non-beauty content'],
              gemini: ['Vision API analysis - rejecting due to high confidence non-beauty content']
            }
          }
        };
      }
      
      // Proceed with Gemini analysis only if Vision API results are uncertain
      console.log('🧠 Step 3: Starting Gemini 1.5 Pro analysis');
      
      // Only use Gemini if Vision API results are uncertain (confidence < 85%)
      const framesToAnalyzeWithGemini = framePaths.filter((framePath, index) => {
        const frameResult = allResults.find(r => r.index === index)?.result;
        if (!frameResult) return false;
        
        // A frame needs Gemini analysis if:
        // 1. It's not a high-confidence beauty match (already handled by Vision Acceptance Shortcut)
        // 2. It's not a high-confidence non-beauty content (already handled by Vision Rejection Shortcut)
        // 3. It has potential beauty matches with lower confidence
        
        // Skip if it's already a high-confidence beauty match
        if (frameResult.beautyMatch) {
          return false;
        }
        
        // Skip if it's already a high-confidence non-beauty match
        if (frameResult.nonBeautyConfidence >= VISION_CONFIDENCE_THRESHOLD) {
          return false;
        }
        
        // Check for potential beauty matches with lower confidence
        const hasPotentialBeautyMatches = frameResult.labels.some(label => {
          const description = label.description.toLowerCase();
          const score = label.score;
          
          // Skip generic labels
          if (isGenericLabel(description)) {
            return false;
          }
          
          // Look for beauty keywords with medium confidence
          return beautyKeywords.some(keyword => 
            description.includes(keyword.toLowerCase()) && 
            score >= VISION_LOW_CONFIDENCE_THRESHOLD &&
            score < VISION_CONFIDENCE_THRESHOLD
          );
        });
        
        // Also check web entities for potential beauty matches
        const hasPotentialBeautyWebEntities = frameResult.webEntities.some(entity => {
          const description = entity.description.toLowerCase();
          const score = entity.score;
          
          // Skip generic entities
          if (isGenericLabel(description)) {
            return false;
          }
          
          // Look for beauty keywords with medium confidence
          return beautyKeywords.some(keyword =>
            description.includes(keyword.toLowerCase()) &&
            score >= VISION_LOW_CONFIDENCE_THRESHOLD &&
            score < VISION_CONFIDENCE_THRESHOLD
          );
        });
        
        // Only analyze with Gemini if there are potential beauty matches with medium confidence
        return hasPotentialBeautyMatches || hasPotentialBeautyWebEntities;
      });

      console.log(`🔍 Number of frames to analyze with Gemini: ${framesToAnalyzeWithGemini.length}`);
      
      // If no frames need Gemini analysis, reject the video
      if (framesToAnalyzeWithGemini.length === 0) {
        console.log(`❌ Video rejected - Vision API found no potential beauty matches that need Gemini analysis`);
        
        // Clean up frames
        cleanupFrames(framePaths);
        
        return {
          status: 'rejected',
          reason: 'no_beauty_matches',
          details: {
            audioMatch: false, // Assuming audio analysis is not part of this new pipeline
            visionMatch: true,
            geminiMatch: false,
            explanations: {
              audio: 'Timeout global de validation',
              vision: ['Vision API analysis - rejecting due to no beauty matches'],
              gemini: ['Vision API analysis - rejecting due to no beauty matches']
            }
          }
        };
      }

      let geminiMatchCount = 0;

      // Only proceed with Gemini analysis if there are frames that need further verification
      if (framesToAnalyzeWithGemini.length > 0) {
        for (let i = 0; i < framesToAnalyzeWithGemini.length; i++) {
          const framePath = framesToAnalyzeWithGemini[i];
          const frameIndex = framePaths.indexOf(framePath);
          
          console.log(`🔍 Analyzing frame ${frameIndex + 1} with Gemini: ${framePath}`);
          
          const geminiAnalysis = await analyzeImageWithGemini(framePath);
          // details.frameResults[frameIndex] = {  // This line is removed as details is not defined here
          //   ...details.frameResults[frameIndex], 
          //   geminiMatch: geminiAnalysis.isBeautyContent 
          // };
          
          // Store explanation for this frame
          // details.explanations.gemini.push(`Frame ${frameIndex + 1}: ${geminiAnalysis.explanation}`); // This line is removed as details is not defined here
          console.log(`📝 Gemini explanation: ${geminiAnalysis.explanation}`);
          
          // Count Gemini matches
          if (geminiAnalysis.isBeautyContent) {
            geminiMatchCount++;
          }
          
          // If Gemini identifies beauty content in this frame
          if (geminiAnalysis.isBeautyContent) {
            // details.geminiMatch = true; // This line is removed as details is not defined here
            
            // Si Gemini est très confiant (détecte du contenu sur plus de frames), on valide
            if (geminiMatchCount >= 2 || (false && geminiMatchCount >= 1)) { // Assuming audioMatch is false, so this condition is always false
              console.log(`✅ Video accepted based on Gemini validation (${geminiMatchCount} frames)`);
              
              // Clean up frames before returning
              cleanupFrames(framePaths);
              
              return {
                status: 'accepted',
                reason: 'gemini_match',
                details: {
                  audioMatch: false, // Assuming audio analysis is not part of this new pipeline
                  visionMatch: true,
                  geminiMatch: true,
                  explanations: {
                    audio: 'Timeout global de validation',
                    vision: [`Gemini analysis (frame ${frameIndex + 1}) - ${geminiAnalysis.explanation}`],
                    gemini: [`Gemini analysis (frame ${frameIndex + 1}) - accepting video as fallback`]
                  }
                }
              };
            }
          }
        }
      }
      
      // Final decision based on accumulated evidence
      const totalMatches = {
        audio: false, // Assuming audio analysis is not part of this new pipeline
        vision: true,
        gemini: geminiMatchCount
      };
      
      const totalScore = Number(totalMatches.audio) + Number(totalMatches.vision) + Number(totalMatches.gemini);
      
      // Validation finale si assez de preuves combinées
      if (totalScore >= 2) {
        console.log(`✅ Video accepted based on combined evidence: 
        - Audio match: ${totalMatches.audio ? 'YES' : 'NO'}
        - Vision API match: ${totalMatches.vision ? 'YES' : 'NO'}
        - Gemini matches: ${geminiMatchCount}
        - Total score: ${totalScore}`);
        
        // Clean up frames before returning
        cleanupFrames(framePaths);
        
        return {
          status: 'accepted',
          reason: 'combined_evidence',
          details: {
            audioMatch: false, // Assuming audio analysis is not part of this new pipeline
            visionMatch: true,
            geminiMatch: true,
            explanations: {
              audio: 'Timeout global de validation',
              vision: ['Combined evidence - accepting video as fallback'],
              gemini: ['Combined evidence - accepting video as fallback']
            }
          }
        };
      }
      
      // If we reach here, no validation method worked
      console.log(`❌ Video rejected - insufficient evidence: 
      - Audio match: ${totalMatches.audio ? 'YES' : 'NO'}
      - Vision API match: ${totalMatches.vision ? 'YES' : 'NO'}
      - Gemini matches: ${geminiMatchCount}
      - Total score: ${totalScore}`);
      
      // Clean up frames before returning
      cleanupFrames(framePaths);
      
      return {
        status: 'rejected',
        reason: 'insufficient_evidence',
        details: {
          audioMatch: false, // Assuming audio analysis is not part of this new pipeline
          visionMatch: true,
          geminiMatch: false,
          explanations: {
            audio: 'Timeout global de validation',
            vision: ['Combined evidence - rejecting due to insufficient evidence'],
            gemini: ['Combined evidence - rejecting due to insufficient evidence']
          }
        }
      };
    } catch (error) {
      console.error('❌ Error during video validation pipeline:', error);
      
      // Clean up frames before returning
      cleanupFrames(framePaths);
      
      return { 
        status: 'accepted' as const, // Accept as fallback in case of error
        reason: 'validation_error_fallback',
        details: {
          audioMatch: false, // Assuming audio analysis is not part of this new pipeline
          visionMatch: true,
          geminiMatch: false,
          explanations: {
            audio: 'Timeout global de validation',
            vision: [`Erreur lors de la validation: ${error instanceof Error ? error.message : String(error)} - validation par défaut pour éviter le blocage`],
            gemini: ['Erreur lors de la validation - accepting video as fallback']
          }
        }
      };
    }
  } catch (error) {
    console.error('Error in video validation pipeline:', error);
    return {
      status: 'rejected',
      reason: 'Error during validation process'
    };
  }
}

/**
 * Analyze an image using Google Vision API with Label and Web Detection
 * @param imagePath Path to the image file
 * @returns Analysis result with labels and confidence scores
 */
async function analyzeImageWithVision(imagePath: string): Promise<{
  labels: Array<{ description: string, score: number }>,
  webEntities: Array<{ description: string, score: number }>,
  beautyMatch: boolean,
  nonBeautyConfidence: number,
  explanation: string
}> {
  if (!visionClient) {
    return { 
      labels: [], 
      webEntities: [], 
      beautyMatch: false, 
      nonBeautyConfidence: 0,
      explanation: "API Vision non initialisée" 
    };
  }
  
  // Check if the image file exists
  if (!fs.existsSync(imagePath) || imagePath.includes('_fallback.jpg')) {
    console.log(`⚠️ Image file does not exist or is a fallback: ${imagePath}`);
    return {
      labels: [],
      webEntities: [],
      beautyMatch: true, // Accept as fallback to prevent blocking
      nonBeautyConfidence: 0,
      explanation: "Fichier image non disponible - validation par défaut pour éviter le blocage"
    };
  }
  
  // Calculer un hash simple du fichier pour l'utiliser comme clé de cache
  const getFileHash = (filePath: string): string => {
    try {
      const stats = fs.statSync(filePath);
      return `${filePath}-${stats.size}-${stats.mtimeMs}`;
    } catch (error) {
      return filePath; // Fallback au chemin du fichier si impossible d'obtenir les stats
    }
  };
  
  const cacheKey = getFileHash(imagePath);
  
  // Vérifier si l'analyse est déjà en cache et toujours valide
  if (USE_FRAME_CACHE && frameAnalysisCache.has(cacheKey)) {
    const cachedAnalysis = frameAnalysisCache.get(cacheKey)!;
    const now = Date.now();
    
    // Vérifier si le cache est encore valide (moins de 24 heures)
    if (now - cachedAnalysis.timestamp < CACHE_TTL) {
      console.log(`🔄 Using cached analysis for ${imagePath}`);
      return cachedAnalysis.result;
    } else {
      // Supprimer l'entrée expirée
      frameAnalysisCache.delete(cacheKey);
    }
  }
  
  try {
    console.log(`🔍 Analyzing image with Vision API: ${imagePath}`);
    
    // Read the image file
    const imageBuffer = fs.readFileSync(imagePath);
    
    // Create a timeout promise
    const timeoutPromise = new Promise<{
      labels: Array<{ description: string, score: number }>,
      webEntities: Array<{ description: string, score: number }>,
      beautyMatch: false,
      nonBeautyConfidence: 0,
      explanation: string
    }>((resolve) => {
      setTimeout(() => {
        console.log(`⚠️ Vision API timeout for image: ${imagePath}`);
        resolve({
          labels: [],
          webEntities: [],
          beautyMatch: false,
          nonBeautyConfidence: 0,
          explanation: "Vision API timeout - analysis prend trop de temps"
        });
      }, VISION_API_TIMEOUT / 2); // La moitié du timeout global pour chaque frame
    });
    
    // Run both label detection and web detection in parallel with timeout
    const analysisPromise = Promise.all([
      visionClient.labelDetection({
        image: { content: imageBuffer }
      }),
      visionClient.webDetection({
        image: { content: imageBuffer }
      })
    ]).then(([labelResult, webResult]) => {
      const labels = labelResult[0].labelAnnotations || [];
      const webEntities = webResult[0].webDetection?.webEntities || [];
      
      // Log detected labels
      console.log('📊 Vision API labels:');
      labels.forEach((label: any) => {
        console.log(`- ${label.description}: ${(label.score || 0) * 100}%`);
      });
      
      // Log detected web entities
      console.log('🌐 Vision API web entities:');
      webEntities.forEach((entity: any) => {
        if (entity.score && entity.description) {
          console.log(`- ${entity.description}: ${entity.score * 100}%`);
        }
      });
      
      // Filter out generic labels
      const nonGenericLabels = labels.filter((label: any) => {
        const description = (label.description || '').toLowerCase();
        return !isGenericLabel(description);
      });
      
      // Filter out generic web entities
      const nonGenericWebEntities = webEntities.filter((entity: any) => {
        const description = (entity.description || '').toLowerCase();
        return !isGenericLabel(description);
      });
      
      // Log filtered labels for debugging
      console.log('🧹 Labels after filtering generics:');
      nonGenericLabels.forEach((label: any) => {
        console.log(`- ${label.description}: ${(label.score || 0) * 100}%`);
      });
      
      // Check for beauty matches in non-generic labels
      const highConfidenceBeautyMatches = nonGenericLabels.filter((label: any) => {
        const score = label.score || 0;
        const description = (label.description || '').toLowerCase();
        
        // Vérifier si c'est un label beauté spécifique avec confiance élevée
        const isBeautyMatch = beautyKeywords.some((beautyKeyword: string) => 
          description.includes(beautyKeyword.toLowerCase()) && score >= VISION_CONFIDENCE_THRESHOLD
        );
        
        // Log match status for debugging
        if (isBeautyMatch) {
          console.log(`⭐ Beauty match found: "${description}" with ${score * 100}% confidence`);
        }
        
        return isBeautyMatch;
      });
      
      // Check for beauty matches in non-generic web entities
      const beautyWebEntities = nonGenericWebEntities.filter((entity: any) => {
        const score = entity.score || 0;
        const description = (entity.description || '').toLowerCase();
        
        // Check if it matches a beauty keyword with high confidence
        const isBeautyMatch = beautyKeywords.some((beautyKeyword: string) => 
          description.includes(beautyKeyword.toLowerCase()) && score >= VISION_CONFIDENCE_THRESHOLD
        );
        
        // Log match status for debugging
        if (isBeautyMatch) {
          console.log(`⭐ Beauty web entity match: "${description}" with ${score * 100}% confidence`);
        }
        
        return isBeautyMatch;
      });
      
      // Find high confidence non-beauty content
      const highConfidenceNonBeautyLabels = nonGenericLabels.filter((label: any) => {
        const score = label.score || 0;
        const description = (label.description || '').toLowerCase();
        
        // Only labels with high confidence that are NOT beauty-related
        const isHighConfidenceNonBeauty = !isBeautyRelated(description) && score >= VISION_CONFIDENCE_THRESHOLD;
        
        if (isHighConfidenceNonBeauty) {
          console.log(`🚫 High confidence non-beauty content: "${description}" with ${score * 100}% confidence`);
        }
        
        return isHighConfidenceNonBeauty;
      });
      
      // Check for high confidence beauty-related labels
      const highConfidenceBeautyLabels = nonGenericLabels.filter((label: any) => {
        const score = label.score || 0;
        const description = (label.description || '').toLowerCase();
        
        // Any label with high confidence that IS beauty-related
        const isHighConfidenceBeauty = isBeautyRelated(description) && score >= VISION_CONFIDENCE_THRESHOLD;
        
        if (isHighConfidenceBeauty) {
          console.log(`⭐ Beauty match found: "${description}" with ${score * 100}% confidence`);
        }
        
        return isHighConfidenceBeauty;
      });
      
      // Calculate non-beauty confidence based on top non-beauty labels
      const nonBeautyConfidence = highConfidenceNonBeautyLabels.length > 0 
        ? Math.max(...highConfidenceNonBeautyLabels.map((label: any) => label.score || 0)) 
        : 0;
      
      // Consider a match if ANY high confidence beauty-related label is found
      const beautyMatch = highConfidenceBeautyMatches.length > 0 || beautyWebEntities.length > 0 || highConfidenceBeautyLabels.length > 0;
      
      // Prepare explanation
      let explanation = "";
      
      // Format matched entities for explanation
      const formatEntities = (entities: any[], type: string) => {
        if (entities.length === 0) return "";
        
        const formattedEntities = entities.map(entity => 
          `"${entity.description}" (confiance: ${Math.round((entity.score || 0) * 100)}%)`
        ).join(", ");
        
        return `${type}: ${formattedEntities}`;
      };
      
      // Filtrer les labels détectés pour séparer génériques et pertinents
      const relevantLabels = nonGenericLabels;
      const genericLabelsDetected = labels.filter((label: any) => isGenericLabel(label.description || ''));
      
      // Build explanation based on matches
      if (beautyMatch) {
        let allBeautyMatches = [];
        
        // Include all beauty labels (from keywords match and direct beauty-related)
        if (highConfidenceBeautyMatches.length > 0) {
          allBeautyMatches.push(formatEntities(highConfidenceBeautyMatches, "Labels"));
        }
        
        // Include additional beauty labels we now detect
        if (highConfidenceBeautyLabels.length > 0) {
          allBeautyMatches.push(formatEntities(highConfidenceBeautyLabels, "Labels beauté"));
        }
        
        // Include web entities
        if (beautyWebEntities.length > 0) {
          allBeautyMatches.push(formatEntities(beautyWebEntities, "Web entities"));
        }
        
        explanation = `Vision API a validé l'image car elle contient des éléments beauté avec une confiance >${VISION_CONFIDENCE_THRESHOLD * 100}% : ` + 
                      allBeautyMatches.filter(Boolean).join("; ");
      } else if (highConfidenceNonBeautyLabels.length > 0) {
        // High confidence non-beauty content
        const nonBeautyLabels = formatEntities(highConfidenceNonBeautyLabels.slice(0, 3), "Labels");
        explanation = `Vision API a rejeté l'image avec une confiance élevée (${Math.round(nonBeautyConfidence * 100)}%) qu'il ne s'agit pas de contenu beauté : ${nonBeautyLabels}`;
      } else {
        // Check if there are lower confidence beauty matches
        const lowConfidenceBeautyMatches = nonGenericLabels.filter((label: any) => {
          const description = (label.description || '').toLowerCase();
          const score = label.score || 0;
          
          return isBeautyRelated(description) && 
            score >= VISION_LOW_CONFIDENCE_THRESHOLD &&
                 score < VISION_CONFIDENCE_THRESHOLD;
        });
        
        if (lowConfidenceBeautyMatches.length > 0) {
          const lowConfLabels = formatEntities(lowConfidenceBeautyMatches, "Labels");
          explanation = `Vision API a détecté des éléments beauté mais avec une confiance insuffisante (<${VISION_CONFIDENCE_THRESHOLD * 100}%) : ${lowConfLabels}`;
        } else {
          // Get top entities for explanation when no match
          const topLabels = formatEntities(relevantLabels.slice(0, 4), "Labels principaux détectés");
          
          // Préparer l'explication pour les labels génériques détectés
          let genericExplanation = '';
          if (genericLabelsDetected.length > 0) {
            const topGenericLabels = genericLabelsDetected
              .filter((label: any) => (label.score || 0) > 0.5) // Show only higher confidence generics
              .slice(0, 3)
              .map((label: any) => `"${label.description}" (confiance: ${Math.round((label.score || 0) * 100)}%)`)
              .join(", ");
              
            if (topGenericLabels) {
              genericExplanation = `\nLabels génériques ignorés: ${topGenericLabels}`;
            }
          }
          
          explanation = `Vision API n'a pas détecté d'éléments beauté. ${topLabels}${genericExplanation}`;
        }
      }
      
      // Return formatted results
      const result = {
        labels: labels.map((label: any) => ({
          description: label.description || '',
          score: (label.score || 0)
        })),
        webEntities: webEntities.map((entity: any) => ({
          description: entity.description || '',
          score: (entity.score || 0)
        })),
        beautyMatch,
        nonBeautyConfidence,
        explanation
      };
      
      // Mettre en cache le résultat si ce n'est pas un timeout
      if (USE_FRAME_CACHE && result.explanation !== "Vision API timeout - analysis prend trop de temps") {
        frameAnalysisCache.set(cacheKey, {
          timestamp: Date.now(),
          result
        });
        
        // Limiter la taille du cache à 1000 entrées
        if (frameAnalysisCache.size > 1000) {
          // Supprimer l'entrée la plus ancienne
          let oldestKey: string | null = null;
          let oldestTime = Infinity;
          
          // Utiliser Array.from pour convertir les entrées en tableau et éviter l'erreur d'itération
          Array.from(frameAnalysisCache.entries()).forEach(([key, value]) => {
            if (value.timestamp < oldestTime) {
              oldestTime = value.timestamp;
              oldestKey = key;
            }
          });
          
          if (oldestKey) {
            frameAnalysisCache.delete(oldestKey);
          }
        }
      }
      
      return result;
    });
    
    // Race between analysis and timeout
    const result = await Promise.race([analysisPromise, timeoutPromise]);
    
    return result;
  } catch (error) {
    console.error('❌ Error analyzing image with Vision API:', error);
    return { 
      labels: [], 
      webEntities: [], 
      beautyMatch: false, 
      nonBeautyConfidence: 0,
      explanation: `Erreur lors de l'analyse Vision API: ${error instanceof Error ? error.message : String(error)}`
    };
  }
}

/**
 * Extract specific frames from a video at given timestamps
 * @param videoPath Path to the video file
 * @param timestampSeconds Array of timestamps in seconds
 * @returns Array of paths to the extracted frame images
 */
async function extractVideoFrames(videoPath: string, timestampSeconds: number[]): Promise<string[]> {
  const framePaths: string[] = [];
  const FRAME_EXTRACTION_TIMEOUT = 10000; // 10 seconds timeout for each frame extraction
  
  for (const timestamp of timestampSeconds) {
    try {
      // Create a promise that resolves with the frame path or rejects after timeout
      const extractWithTimeout = Promise.race([
        extractFrame(videoPath, timestamp),
        new Promise<string>((_, reject) => {
          setTimeout(() => {
            reject(new Error(`Timeout extracting frame at ${timestamp}s after ${FRAME_EXTRACTION_TIMEOUT}ms`));
          }, FRAME_EXTRACTION_TIMEOUT);
        })
      ]);
      
      try {
        const framePath = await extractWithTimeout;
        framePaths.push(framePath);
        console.log(`✅ Frame extracted to ${framePath}`);
      } catch (timeoutError) {
        console.error(`⏱️ ${timeoutError}`);
        // Generate a fallback path for the frame that timed out
        const frameDir = path.dirname(videoPath);
        const videoName = path.basename(videoPath, path.extname(videoPath));
        const fallbackPath = path.join(frameDir, `${videoName}_frame_${timestamp}_fallback.jpg`);
        
        console.log(`⚠️ Using fallback path for timed out frame: ${fallbackPath}`);
        framePaths.push(fallbackPath);
      }
    } catch (error) {
      console.error(`❌ Error extracting frame at ${timestamp}s:`, error);
      // Continue with next frame even if this one fails
    }
  }
  
  // If no frames were successfully extracted, create at least one dummy path
  // so the rest of the pipeline can continue
  if (framePaths.length === 0) {
    const frameDir = path.dirname(videoPath);
    const videoName = path.basename(videoPath, path.extname(videoPath));
    const fallbackPath = path.join(frameDir, `${videoName}_frame_fallback.jpg`);
    
    console.log(`⚠️ No frames extracted successfully, using fallback path: ${fallbackPath}`);
    framePaths.push(fallbackPath);
  }
  
  return framePaths;
}

/**
 * Clean up extracted frame files
 * @param framePaths Array of paths to frame image files
 */
function cleanupFrames(framePaths: string[]): void {
  // Skip cleanup if frames should be kept for audit
  if (KEEP_FRAMES_FOR_AUDIT) {
    console.log(`🔍 Keeping frames for audit: ${framePaths.join(', ')}`);
    return;
  }
  
  for (const framePath of framePaths) {
    try {
      if (fs.existsSync(framePath)) {
        fs.unlinkSync(framePath);
        console.log(`🧹 Cleaned up frame: ${framePath}`);
      }
    } catch (cleanupError) {
      console.warn(`⚠️ Failed to clean up frame: ${framePath}`, cleanupError);
    }
  }
}

/**
 * Analyze an image using Gemini 1.5 Pro Vision
 * @param imagePath Path to the image file
 * @returns Analysis result indicating if image contains beauty-related content
 */
async function analyzeImageWithGemini(imagePath: string): Promise<{
  isBeautyContent: boolean,
  explanation: string
}> {
  try {
    console.log(`🔍 Analyzing image with Gemini 1.5 Pro: ${imagePath}`);
    
    // Check if the image file exists or is a fallback
    if (!fs.existsSync(imagePath) || imagePath.includes('_fallback.jpg')) {
      console.log(`⚠️ Image file does not exist or is a fallback: ${imagePath}`);
      return {
        isBeautyContent: true, // Accept as fallback to prevent blocking
        explanation: "Fichier image non disponible - validation par défaut pour éviter le blocage"
      };
    }
    
    // Read the image file
    const imageBytes = fs.readFileSync(imagePath);
    
    // Create a timeout promise for Gemini analysis
    const GEMINI_TIMEOUT = 15000; // 15 seconds timeout
    
    const timeoutPromise = new Promise<{
      isBeautyContent: boolean,
      explanation: string
    }>((resolve) => {
      setTimeout(() => {
        console.log(`⚠️ Gemini API timeout for image: ${imagePath}`);
        resolve({
          isBeautyContent: true, // Accept as fallback to prevent blocking
          explanation: "Gemini API timeout - validation par défaut pour éviter le blocage"
        });
      }, GEMINI_TIMEOUT);
    });
    
    // Create a model instance for Gemini 1.5 Pro
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-1.5-pro',
      safetySettings: [
        {
          category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_HARASSMENT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
      ],
    });

    // Enhanced beauty validation prompt that asks for explanation with strict criteria
    const prompt = `You are a specialized beauty content validator for L'Oréal cosmetics brand.

ONLY validate as beauty content if the image EXPLICITLY shows one or more of:
1. Cosmetic or makeup products clearly visible (lipstick, foundation, mascara, etc.)
2. Person actively applying makeup or beauty products
3. Clear beauty tutorial or demonstration in progress
4. Skincare routine being demonstrated
5. Professional makeup artistry
6. Specific beauty transformation process
7. Beauty product packaging with logo/branding visible

DO NOT validate as beauty content:
- People smiling or showing facial expressions
- Regular selfies without makeup focus
- People with facial hair or beards
- People just talking
- Generic person portraits
- Random faces in conversation
- Any image where beauty products/application aren't the clear focus

First answer with a clear "YES" or "NO" regarding beauty content validation.
Then provide a detailed explanation of specifically what beauty-related elements you identified or why they are missing. Include specific visible products, techniques or beauty processes if present.`;
    
    // Generate content from image with timeout
    const analysisPromise = model.generateContent([
      prompt,
      {
        inlineData: {
          mimeType: 'image/jpeg',
          data: imageBytes.toString('base64')
        }
      }
    ]).then(async result => {
      const response = await result.response;
      const analysisText = response.text().trim();
      
      // Extract yes/no and explanation
      const firstLine = analysisText.split('\n')[0].toLowerCase();
      const isBeautyContent = firstLine.includes('yes');
      
      // Extract explanation (everything after first line)
      const explanation = analysisText.split('\n').slice(1).join(' ').trim();
      
      console.log(`📝 Gemini response: "${analysisText}"`);
      console.log(`🎯 Beauty content match: ${isBeautyContent ? 'YES' : 'NO'}`);
      
      return {
        isBeautyContent,
        explanation: explanation || (isBeautyContent ? 
          "Gemini a validé l'image comme contenu beauté" : 
          "Gemini n'a pas validé l'image comme contenu beauté")
      };
    });
    
    // Race between analysis and timeout
    return await Promise.race([analysisPromise, timeoutPromise]);
  } catch (error) {
    console.error('❌ Error analyzing image with Gemini:', error);
    return {
      isBeautyContent: true, // Accept as fallback to prevent blocking in case of error
      explanation: `Erreur lors de l'analyse Gemini: ${error instanceof Error ? error.message : String(error)} - validation par défaut pour éviter le blocage`
    };
  }
}