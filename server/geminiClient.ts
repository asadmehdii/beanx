import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { ffmpegProcessor } from './ffmpeg.js';
import { SpeechClient } from '@google-cloud/speech';
import { protos } from '@google-cloud/speech';

dotenv.config();

// Initialize the Google Generative AI client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// Update model definitions to use Gemini 1.5 Pro
const GEMINI_MODEL_VISION = 'gemini-1.5-pro'; // Updated to Gemini 1.5 Pro
const GEMINI_MODEL_TEXT = 'gemini-1.5-pro';  // Updated to Gemini 1.5 Pro

function resolveGoogleKeyFile(): string | null {
  // Priority 1: GOOGLE_APPLICATION_CREDENTIALS
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS && fs.existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)) {
    return process.env.GOOGLE_APPLICATION_CREDENTIALS;
  }
  // Priority 2: GOOGLE_CLOUD_KEY_FILE
  if (process.env.GOOGLE_CLOUD_KEY_FILE && fs.existsSync(process.env.GOOGLE_CLOUD_KEY_FILE)) {
    return process.env.GOOGLE_CLOUD_KEY_FILE;
  }
  // Priority 3: common repo paths
  const candidates = [
    path.join(process.cwd(), 'credentials', 'google-credentials.json'),
    path.join(process.cwd(), 'server', 'credentials', 'google-credentials.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

// Initialize the Google Speech-to-Text client if credentials are available
let speechClient: SpeechClient | null = null;
try {
  const keyFile = resolveGoogleKeyFile();
  if (keyFile) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = keyFile;
    speechClient = new SpeechClient({ keyFilename: keyFile });
    console.log(`✅ Client Speech-to-Text initialisé (key: ${path.basename(keyFile)})`);
  } else {
    console.warn('⚠️ Aucune clé Google trouvée pour Speech-to-Text (set GOOGLE_APPLICATION_CREDENTIALS). STT sera désactivé.');
  }
} catch (error: unknown) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error('⚠️ Impossible d\'initialiser le client Speech-to-Text:', errorMessage);
  console.log('💡 Passage direct à l\'analyse des frames si aucun audio n\'est détecté');
}

// Types pour Speech-to-Text
type RecognitionConfig = protos.google.cloud.speech.v1.IRecognitionConfig;
type RecognitionAudio = protos.google.cloud.speech.v1.IRecognitionAudio;
type RecognizeRequest = protos.google.cloud.speech.v1.IRecognizeRequest;
type AudioEncoding = protos.google.cloud.speech.v1.RecognitionConfig.AudioEncoding;

/**
 * Transcribes audio from a video file
 * Utilise Google Speech-to-Text si disponible, sinon retourne une chaîne vide
 * @param filePath Path to the audio/video file
 * @returns Transcribed text as string
 */
export async function transcribeAudio(filePath: string): Promise<string> {
  try {
    console.log(`🎤 Traitement audio pour: ${filePath}`);
    
    // Vérifier si le fichier existe
    if (!fs.existsSync(filePath)) {
      console.error(`❌ Fichier non trouvé: ${filePath}`);
      return '';
    }
    
    // Si Speech-to-Text n'est pas configuré, retourner une chaîne vide
    if (!speechClient) {
      console.log('⚠️ Client Speech-to-Text non disponible, aucune transcription effectuée');
      return '';
    }
    
    // Extraire l'audio si c'est une vidéo
    const audioPath = filePath.endsWith('.wav') 
      ? filePath 
      : await extractAudioFromVideo(filePath);
    
    // Lire le fichier audio
    const audioBytes = fs.readFileSync(audioPath);
    const audioContent = audioBytes.toString('base64');
    
    // Configurer la requête de reconnaissance vocale
    const config: RecognitionConfig = {
      encoding: protos.google.cloud.speech.v1.RecognitionConfig.AudioEncoding.LINEAR16,
      sampleRateHertz: 16000,
      languageCode: 'fr-FR',
      alternativeLanguageCodes: ['en-US'],
      model: 'default',
      enableAutomaticPunctuation: true,
      enableWordTimeOffsets: false,
    };
    
    const audio: RecognitionAudio = {
      content: audioContent,
    };
    
    const request: RecognizeRequest = {
      config,
      audio,
    };
    
    // Effectuer la reconnaissance vocale
    console.log('🔄 Traitement de la transcription en cours...');
    const [response] = await speechClient.recognize(request);
    
    // Extraire la transcription
    let transcript = '';
    if (response && response.results && response.results.length > 0) {
      transcript = response.results
        .map((result: any) => {
          if (result.alternatives && result.alternatives[0]) {
            return result.alternatives[0].transcript || '';
          }
          return '';
        })
        .join(' ');
    }
    
    // Si la transcription est vide, retourner une chaîne vide
    if (!transcript) {
      console.log('⚠️ Transcription vide, passage direct à l\'analyse des frames');
      return '';
    }
    
    console.log(`✅ Transcription terminée (${transcript.length} caractères):`);
    console.log(`📝 "${transcript.substring(0, 100)}${transcript.length > 100 ? '...' : ''}"`);
    
    // Nettoyer le fichier audio temporaire si on l'a extrait
    if (audioPath !== filePath && fs.existsSync(audioPath)) {
      fs.unlinkSync(audioPath);
    }
    
    return transcript.toLowerCase();
  } catch (error) {
    console.error('❌ Erreur de transcription audio:', error);
    
    // En cas d'erreur, retourner une chaîne vide
    console.log('⚠️ Erreur lors de la transcription, passage direct à l\'analyse des frames');
    return '';
  }
}

/**
 * Analyzes an image using Gemini
 * @param imagePath Path to the image file
 * @param sponsor Name of the sponsor to check for (e.g., "L'Oréal")
 * @returns Analysis result with match information
 */
export async function analyzeImage(imagePath: string, sponsor: string): Promise<{ 
  matches: boolean,
  confidence: number,
  detectedItems: string[]
}> {
  try {
    console.log(`🔍 Analyzing image for ${sponsor} content: ${imagePath}`);
    
    // Read the image file
    const imageBytes = fs.readFileSync(imagePath);
    
    // Create a model instance using Gemini 1.5 Pro
    const model = genAI.getGenerativeModel({ 
      model: GEMINI_MODEL_VISION, // Use the updated model constant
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

    // Sponsor-specific prompts
    let prompt = '';
    if (sponsor === "L'Oréal") {
      prompt = `Analyze this image and determine if it contains any L'Oréal branded content, products, beauty or makeup related imagery.
      
      Look specifically for:
      1. L'Oréal logos, text, or explicit branding
      2. L'Oréal products (makeup, skincare, haircare, color)
      3. L'Oréal packaging or advertisements
      4. L'Oréal color schemes (black, white, gold, rose gold)
      5. L'Oréal ambassadors, models, or beauty influencers
      6. Makeup application scenes or tutorials
      7. Skincare routines or demonstrations
      8. Hair styling, coloring, or treatment scenes
      9. Beauty product displays or collections
      10. Professional makeup artists working on models
      11. Close-ups of made-up faces, eyes, lips
      12. Before/after beauty transformations
      13. Cosmetic ingredients or beauty technology
      
      If the image doesn't contain L'Oréal branding specifically but shows beauty/makeup content that aligns with L'Oréal's product categories (makeup, skincare, haircare), consider it a potential match with lower confidence.
      
      Respond in JSON format with these fields:
      {
        "matches": true/false,
        "confidence": 0-100,
        "detectedItems": ["list of L'Oréal or beauty/makeup related items detected"],
        "reasoning": "Brief explanation of your decision"
      }`;
    } else {
      // Generic prompt for other sponsors
      prompt = `Analyze this image and determine if it contains any ${sponsor} branded content, products, or imagery.
      Look for:
      1. ${sponsor} logos, text, or branding
      2. ${sponsor} products
      3. ${sponsor} packaging or advertisements
      4. Visual elements strongly associated with ${sponsor}
      
      Respond in JSON format with these fields:
      {
        "matches": true/false,
        "confidence": 0-100,
        "detectedItems": ["list of ${sponsor} items detected"]
      }`;
    }
    
    // Generate content from image
    const result = await model.generateContent([
      {
        inlineData: {
          mimeType: 'image/jpeg',
          data: imageBytes.toString('base64')
        }
      },
      prompt
    ]);

    const response = await result.response;
    const analysisText = response.text();
    
    // Parse JSON response
    try {
      // Extract JSON from potential text wrapping
      const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No valid JSON found in response');
      }
      
      const analysisResult = JSON.parse(jsonMatch[0]);
      console.log(`✅ Image analysis completed: ${analysisResult.matches ? 'MATCH' : 'NO MATCH'} (${analysisResult.confidence}% confidence)`);
      if (analysisResult.reasoning) {
        console.log(`📝 Reasoning: ${analysisResult.reasoning}`);
      }
      
      return {
        matches: analysisResult.matches || false,
        confidence: analysisResult.confidence || 0,
        detectedItems: analysisResult.detectedItems || []
      };
    } catch (parseError) {
      console.error('Error parsing Gemini response:', parseError);
      console.log('Raw response:', analysisText);
      return {
        matches: false,
        confidence: 0,
        detectedItems: []
      };
    }
  } catch (error) {
    console.error('❌ Error analyzing image:', error);
    return {
      matches: false,
      confidence: 0,
      detectedItems: []
    };
  }
}

/**
 * Extracts audio from a video file using ffmpeg command
 * @param videoPath Path to the video file
 * @returns Path to the extracted audio file
 */
async function extractAudioFromVideo(videoPath: string): Promise<string> {
  const outputPath = path.join(
    path.dirname(videoPath),
    `${path.basename(videoPath, path.extname(videoPath))}_audio.wav`
  );
  
  try {
    await ffmpegProcessor.extractAudio(videoPath, outputPath);
    console.log(`✅ Audio extracted to ${outputPath}`);
    
    return outputPath;
  } catch (error) {
    console.error('❌ Error extracting audio:', error);
    throw error;
  }
}

/**
 * Gets sponsor-specific keywords for audio transcript matching
 * @param sponsorId ID of the sponsor
 * @returns Array of keywords associated with the sponsor
 */
export function getSponsorKeywords(sponsorId: number): string[] {
  // Default to L'Oréal (ID 5)
  if (sponsorId === 5) {
    return [
      // Marque et identité
      "l'oréal", "loreal", "l'oréal paris", "because you're worth it", "because i'm worth it", "worth it",
      
      // Produits et catégories de beauté
      "beauty", "beauté", "makeup", "maquillage", "cosmetics", "cosmétique", 
      "skincare", "soin de la peau", "soin visage", "hair care", "soin cheveux",
      
      // Types de produits spécifiques
      "foundation", "fond de teint", "mascara", "lipstick", "rouge à lèvres", 
      "eyeshadow", "fard à paupières", "concealer", "anti-cernes",
      "blush", "eyeliner", "contour", "highlighter", "illuminateur",
      "moisturizer", "hydratant", "serum", "sérum", "cleanser", "nettoyant",
      "shampoo", "shampooing", "conditioner", "après-shampooing", "hair color", "coloration",
      "nail polish", "vernis à ongles", "sunscreen", "crème solaire", "anti-aging", "anti-âge",
      
      // Terminologie beauté
      "hydration", "hydratation", "glow", "éclat", "radiance", "radiant", "lumineux",
      "nourishing", "nourrissant", "volumizing", "volumisant", "lifting", "firming", "raffermissant",
      "coverage", "couvrance", "pigmented", "pigmenté", "shade", "teinte", "tone", "tonalité",
      "complexion", "teint", "finish", "fini", "matte", "mat", "glossy", "brillant", "satin"
    ];
  }
  
  // Add more sponsors as needed
  return [];
}

/**
 * Checks if a transcript contains any of the given keywords
 * @param transcript Transcript text to check
 * @param keywords Array of keywords to look for
 * @returns True if at least one keyword is found
 */
export function matchesKeywords(transcript: string, keywords: string[]): boolean {
  if (!transcript || !keywords.length) return false;
  
  const lowerTranscript = transcript.toLowerCase();
  return keywords.some(keyword => lowerTranscript.includes(keyword.toLowerCase()));
}

/**
 * Extracts a frame from a video at a specific timestamp
 * @param videoPath Path to the video file
 * @param timeInSeconds Timestamp in seconds to extract the frame
 * @returns Path to the extracted frame image file
 */
export async function extractFrame(videoPath: string, timeInSeconds: number): Promise<string> {
  const outputPath = path.join(
    path.dirname(videoPath),
    `${path.basename(videoPath, path.extname(videoPath))}_frame_${timeInSeconds.toFixed(0)}.jpg`
  );
  
  try {
    await ffmpegProcessor.extractFrame(videoPath, timeInSeconds, outputPath);
    console.log(`✅ Frame extracted to ${outputPath}`);
    
    return outputPath;
  } catch (error) {
    console.error('❌ Error extracting frame:', error);
    throw error;
  }
}

/**
 * Gets the duration of a video file in seconds
 * @param videoPath Path to the video file
 * @returns Duration in seconds
 */
export async function getVideoDuration(videoPath: string): Promise<number> {
  try {
    const durationInSeconds = await ffmpegProcessor.getVideoDuration(videoPath);
    
    if (isNaN(durationInSeconds) || durationInSeconds <= 0) {
      throw new Error('Invalid duration returned from ffmpeg');
    }
    
    console.log(`📊 Video duration: ${durationInSeconds} seconds`);
    return durationInSeconds;
  } catch (error) {
    console.error('❌ Error getting video duration:', error);
    throw error;
  }
} 