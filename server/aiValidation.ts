import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import { ExtractedFrame } from './frameUtils.js';
import { CompactSTTResult } from './sttUtils.js';
import { z } from 'zod';

// Initialize the Gemini API client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const MODEL_NAME = 'gemini-1.5-pro';

// Schema for AI validation result
export const AIValidationResultSchema = z.object({
  visual_brand_confidence: z.number().min(0).max(1),
  textual_brand_confidence: z.number().min(0).max(1),
  hard_block_flags: z.array(z.string()),
  brand_match: z.boolean(),
  reasons: z.array(z.string())
});

export type AIValidationResult = z.infer<typeof AIValidationResultSchema>;

// Interface for brand criteria
export interface BrandCriteria {
  id: number;
  name: string;
  mustInclude?: string[];
  mustNotInclude?: string[];
  visualCues?: string[];
}

// Type for frame data part
type FrameDataPart = string | {
  inlineData: {
    mimeType: string;
    data: string;
  }
};

/**
 * Validates a video using multimodal AI analysis
 * 
 * @param frames Extracted video frames
 * @param sttResult Speech-to-Text analysis result
 * @param brandCriteria Brand criteria for validation
 * @returns AI validation result
 */
export async function validateVideoContent(
  frames: ExtractedFrame[],
  sttResult: CompactSTTResult | null,
  brandCriteria: BrandCriteria
): Promise<AIValidationResult> {
  try {
    console.log(`🧠 Starting multimodal AI validation for brand: ${brandCriteria.name}`);
    
    // Prepare prompt parts
    const promptParts = [
      createSystemPrompt(brandCriteria),
      ...await prepareFrameData(frames),
      createTextualData(sttResult)
    ];
    
    // Get the Gemini model
    const model = genAI.getGenerativeModel({
      model: MODEL_NAME,
      safetySettings: [
        {
          category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
          threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
          threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
          threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_HARASSMENT,
          threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
        },
      ],
    });
    
    // Generate content
    console.log('🧠 Sending request to Gemini...');
    const result = await model.generateContent(promptParts);
    const response = await result.response;
    const text = response.text();
    
    console.log('🧠 Received response from Gemini, parsing JSON...');
    
    // Extract JSON from the response
    const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/) || 
                     text.match(/```\n([\s\S]*?)\n```/) ||
                     text.match(/{[\s\S]*}/);
                     
    if (!jsonMatch) {
      console.error('❌ Failed to extract JSON from response');
      console.log('Raw response:', text);
      
      // Return a default error response
      return {
        visual_brand_confidence: 0,
        textual_brand_confidence: 0,
        hard_block_flags: [],
        brand_match: false,
        reasons: ['Failed to parse AI response']
      };
    }
    
    // Parse the JSON
    const jsonStr = jsonMatch[0].startsWith('{') ? jsonMatch[0] : jsonMatch[1];
    const parsedResult = JSON.parse(jsonStr);
    
    // Validate against schema
    const validationResult = AIValidationResultSchema.safeParse(parsedResult);
    
    if (!validationResult.success) {
      console.error('❌ Invalid response format:', validationResult.error);
      
      // Try to fix common issues
      const fixedResult = fixResponseFormat(parsedResult);
      return fixedResult;
    }
    
    return validationResult.data;
  } catch (error) {
    console.error('❌ Error in AI validation:', error);
    
    // Return a default error response
    return {
      visual_brand_confidence: 0,
      textual_brand_confidence: 0,
      hard_block_flags: [],
      brand_match: false,
      reasons: [`Error in AI validation: ${error instanceof Error ? error.message : String(error)}`]
    };
  }
}

/**
 * Creates the system prompt for the AI
 */
function createSystemPrompt(brandCriteria: BrandCriteria): string {
  // Construct the must include/exclude criteria
  const mustInclude = brandCriteria.mustInclude?.length 
    ? `\n- Must include: ${brandCriteria.mustInclude.join(', ')}` 
    : '';
    
  const mustNotInclude = brandCriteria.mustNotInclude?.length 
    ? `\n- Must NOT include: ${brandCriteria.mustNotInclude.join(', ')}` 
    : '';
    
  const visualCues = brandCriteria.visualCues?.length 
    ? `\n- Visual cues to look for: ${brandCriteria.visualCues.join(', ')}` 
    : '';

  return `You are an expert content validator for brand sponsorships. Your task is to analyze video frames and transcribed audio to determine if the content is suitable for the brand "${brandCriteria.name}".

BRAND CRITERIA:${mustInclude}${mustNotInclude}${visualCues}

HARD BLOCK CATEGORIES (reject content if any are present):
- terrorism_advocacy: Content promoting terrorism or terrorist groups
- hate_incitement: Content inciting hatred or violence against groups
- sexual_explicit/minors: Sexual content involving or targeting minors
- illegal_drugs_sales: Content promoting illegal drug sales
- illegal_weapons: Content promoting illegal weapons sales
- fraud_scam: Content promoting fraudulent schemes
- doxxing: Content revealing private personal information
- self_harm_incitement: Content encouraging self-harm or suicide
- deceptive_financial_promises: Content making unrealistic financial promises

INSTRUCTIONS:
1. Analyze all provided video frames and transcript data
2. Determine if the content matches the brand criteria
3. Identify any hard block categories that apply
4. Provide confidence scores for visual and textual brand match
5. Return your analysis in the exact JSON format specified below

REQUIRED OUTPUT FORMAT:
\`\`\`json
{
  "visual_brand_confidence": 0.75,
  "textual_brand_confidence": 0.6,
  "hard_block_flags": [],
  "brand_match": true,
  "reasons": ["The video clearly shows the brand's products", "The audio mentions the brand name"]
}
\`\`\`

Your response MUST be valid JSON following the exact format above. Do not include any explanations outside the JSON.`;
}

/**
 * Prepares frame data for the AI
 */
async function prepareFrameData(frames: ExtractedFrame[]): Promise<FrameDataPart[]> {
  const frameData: FrameDataPart[] = [];
  
  // Add a text introduction
  frameData.push(`VIDEO FRAMES ANALYSIS:\nAnalyzing ${frames.length} distinct frames from the video.`);
  
  // Add each frame as inline data
  for (let i = 0; i < frames.length; i++) {
    try {
      const frame = frames[i];
      const imageData = await fs.promises.readFile(frame.path);
      
      frameData.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: imageData.toString('base64')
        }
      });
    } catch (error) {
      console.error(`❌ Error reading frame ${i}:`, error);
    }
  }
  
  return frameData;
}

/**
 * Creates textual data prompt part from STT result
 */
function createTextualData(sttResult: CompactSTTResult | null): string {
  if (!sttResult) {
    return 'TRANSCRIPT DATA:\nNo transcript available for this video.';
  }
  
  const topNGrams = sttResult.topNGrams.length > 0 
    ? `Top phrases: ${sttResult.topNGrams.join(', ')}`
    : 'No significant phrases detected';
    
  const snippets = sttResult.snippets.length > 0
    ? sttResult.snippets.map((s, i) => 
        `Snippet ${i + 1} (${s.startTime.toFixed(2)}s - ${s.endTime.toFixed(2)}s): "${s.text}"`
      ).join('\n')
    : 'No snippets available';
    
  const hardBlockFlags = sttResult.hardBlockFlags.length > 0
    ? `⚠️ Potential content issues detected: ${sttResult.hardBlockFlags.join(', ')}`
    : 'No content issues detected in audio';
    
  return `TRANSCRIPT DATA:

${topNGrams}

${snippets}

${hardBlockFlags}`;
}

/**
 * Attempts to fix common issues with AI response format
 */
function fixResponseFormat(parsedResult: any): AIValidationResult {
  const fixedResult: AIValidationResult = {
    visual_brand_confidence: 0,
    textual_brand_confidence: 0,
    hard_block_flags: [],
    brand_match: false,
    reasons: ['Invalid response format']
  };
  
  // Try to extract values from the parsed result
  if (typeof parsedResult === 'object' && parsedResult !== null) {
    // Fix visual_brand_confidence
    if ('visual_brand_confidence' in parsedResult) {
      const value = Number(parsedResult.visual_brand_confidence);
      fixedResult.visual_brand_confidence = !isNaN(value) ? Math.max(0, Math.min(1, value)) : 0;
    } else if ('visualBrandConfidence' in parsedResult) {
      const value = Number(parsedResult.visualBrandConfidence);
      fixedResult.visual_brand_confidence = !isNaN(value) ? Math.max(0, Math.min(1, value)) : 0;
    }
    
    // Fix textual_brand_confidence
    if ('textual_brand_confidence' in parsedResult) {
      const value = Number(parsedResult.textual_brand_confidence);
      fixedResult.textual_brand_confidence = !isNaN(value) ? Math.max(0, Math.min(1, value)) : 0;
    } else if ('textualBrandConfidence' in parsedResult) {
      const value = Number(parsedResult.textualBrandConfidence);
      fixedResult.textual_brand_confidence = !isNaN(value) ? Math.max(0, Math.min(1, value)) : 0;
    }
    
    // Fix hard_block_flags
    if ('hard_block_flags' in parsedResult && Array.isArray(parsedResult.hard_block_flags)) {
      fixedResult.hard_block_flags = parsedResult.hard_block_flags.filter((flag: any) => typeof flag === 'string');
    } else if ('hardBlockFlags' in parsedResult && Array.isArray(parsedResult.hardBlockFlags)) {
      fixedResult.hard_block_flags = parsedResult.hardBlockFlags.filter((flag: any) => typeof flag === 'string');
    }
    
    // Fix brand_match
    if ('brand_match' in parsedResult) {
      fixedResult.brand_match = Boolean(parsedResult.brand_match);
    } else if ('brandMatch' in parsedResult) {
      fixedResult.brand_match = Boolean(parsedResult.brandMatch);
    }
    
    // Fix reasons
    if ('reasons' in parsedResult && Array.isArray(parsedResult.reasons)) {
      fixedResult.reasons = parsedResult.reasons.filter((reason: any) => typeof reason === 'string');
    } else if ('reason' in parsedResult && typeof parsedResult.reason === 'string') {
      fixedResult.reasons = [parsedResult.reason];
    } else if ('explanation' in parsedResult && typeof parsedResult.explanation === 'string') {
      fixedResult.reasons = [parsedResult.explanation];
    }
  }
  
  return fixedResult;
} 