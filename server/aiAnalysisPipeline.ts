import fs from 'fs';
import path from 'path';
import { SpeechClient } from '@google-cloud/speech';
import { protos } from '@google-cloud/speech';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { storage } from './storage.js';
import { db } from './db.js';
import { aiPrompts } from '../shared/schema.js';
import { eq, and } from 'drizzle-orm';
import { ExtractedFrames } from './videoProcessor.js';
import { exec as execCallback } from 'child_process';
import { promisify } from 'util';

const exec = promisify(execCallback);

// Optimisation: Utiliser des constantes pour les configurations réutilisables
const BASE_LANGUAGE = 'fr-FR';
const ALT_LANGUAGES = ['en-US'];

const GEMINI_MODEL_NAME = 'gemini-1.5-pro';
const MIN_KEYWORDS_MATCH = 2;
const AUDIO_EXTRACT_TIMEOUT = 10000; // 10 secondes maximum pour l'extraction audio

function resolveGoogleKeyFile(): string | null {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS && fs.existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)) {
    return process.env.GOOGLE_APPLICATION_CREDENTIALS;
  }
  if (process.env.GOOGLE_CLOUD_KEY_FILE && fs.existsSync(process.env.GOOGLE_CLOUD_KEY_FILE)) {
    return process.env.GOOGLE_CLOUD_KEY_FILE;
  }
  const candidates = [
    path.join(process.cwd(), 'credentials', 'google-credentials.json'),
    path.join(process.cwd(), 'server', 'credentials', 'google-credentials.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

// Initialize the Google Speech-to-Text client
let speechClient: SpeechClient | null = null;
try {
  const keyFile = resolveGoogleKeyFile();
  if (keyFile) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = keyFile;
    speechClient = new SpeechClient({ keyFilename: keyFile });
    console.log(`✅ Client Speech-to-Text initialisé (key: ${path.basename(keyFile)})`);
  } else {
    console.warn('⚠️ Aucune clé Google trouvée pour Speech-to-Text (set GOOGLE_APPLICATIONS_CREDENTIALS). STT sera désactivé.');
  }
} catch (error: unknown) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error('⚠️ Failed to initialize Speech-to-Text client:', errorMessage);
}

// Initialize the Google Generative AI client with Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
// Optimisation: Pré-initialiser le modèle Gemini pour éviter la latence de création à chaque appel
const geminiModel = genAI.getGenerativeModel({ model: GEMINI_MODEL_NAME });

/**
 * Optimized complete analysis pipeline
 * Combines Speech-to-Text with Gemini as intelligent fallback
 * Removed Google Vision to reduce costs and complexity
 */
export async function runCompleteAnalysis(
  videoPath: string,
  extractedFrames: ExtractedFrames,
  sponsorId: number,
  progressCallback?: (progress: string) => void
): Promise<{
  status: 'accepted' | 'rejected',
  reason: string,
  details: {
    audioMatch: boolean,
    visionMatch: boolean,
    geminiMatch: boolean,
    transcriptKeywords?: string[],
    visionLabels?: any[],
    explanations: {
      audio: string,
      vision: string[],
      gemini?: string[]
    }
  }
}> {
  try {
    // Récupérer les prompts de validation pour le sponsor
    const sponsor = await storage.getBrandById(sponsorId);
    
    // Vérifier que le sponsor existe
    if (!sponsor) {
      throw new Error(`Sponsor with ID ${sponsorId} not found`);
    }
    
    // Obtenir les critères de validation du sponsor
    const validationPrompts = getValidationPrompts(sponsor);
    
    // STEP 1: Vérification du contenu audio via Speech-to-Text (priorité absolue)
    if (progressCallback) progressCallback('audio_analysis_started');
    const audioPath = await extractAudioWithTimeout(videoPath);
    
    // Si l'extraction audio a échoué, passer directement à Gemini
    if (!audioPath) {
      console.log('⚠️ Audio extraction failed, skipping Speech-to-Text check');
      if (progressCallback) progressCallback('audio_extraction_failed');
    } else {
      console.log('🎤 Running Speech-to-Text safety check...');
      
      // Vérifier si l'audio contient du contenu sensible
      const speechResult = await runSpeechToTextForSafetyCheck(audioPath);
      
      // Si du contenu sensible est détecté, rejeter la vidéo immédiatement
      if (!speechResult.safeContent) {
        console.log('❌ Sensitive content detected in audio, rejecting video immediately');
        if (progressCallback) progressCallback('rejected_by_audio_safety');
        
        return {
          status: 'rejected',
          reason: 'Contenu audio inapproprié: ' + speechResult.reason,
          details: {
            audioMatch: false,
            visionMatch: false,
            geminiMatch: false,
            transcriptKeywords: [],
            explanations: {
              audio: speechResult.reason,
              vision: []
            }
          }
        };
      }
      
      console.log('✅ No sensitive content detected in audio, continuing with analysis');
    }

    // STEP 2: Analyse Gemini des frames de la vidéo
    if (progressCallback) progressCallback('gemini_analysis_started');
    console.log('🧠 Step 2: Starting Gemini analysis...');
    
    const geminiResult = await runGeminiAnalysis(videoPath, extractedFrames, validationPrompts);
    if (progressCallback) progressCallback('gemini_analysis_completed');
    
    // Si l'analyse Gemini rejette le contenu visuel
    if (!geminiResult.match) {
      console.log('❌ Gemini rejected visual content');
      return {
        status: 'rejected',
        reason: 'Contenu visuel inapproprié ou ne correspondant pas aux critères',
        details: {
          audioMatch: true,  // On n'aurait pas atteint cette étape si l'audio avait été rejeté
          visionMatch: false,
          geminiMatch: false,
          explanations: {
            audio: 'Contenu audio validé',
            vision: [],
            gemini: geminiResult.explanations
          }
        }
      };
    }
    
    // STEP 3: Validation complète
    console.log('✅ Video accepted - audio match and no inappropriate content');
    if (progressCallback) progressCallback('all_checks_passed');
    
    return {
      status: 'accepted',
      reason: 'Contenu validé',
      details: {
        audioMatch: true,
        visionMatch: true,
        geminiMatch: true,
        explanations: {
          audio: 'Contenu audio validé',
          vision: [],
          gemini: geminiResult.explanations
        }
      }
    };
  } catch (error) {
    console.error('❌ Error during complete analysis:', error);
    
    return {
      status: 'rejected',
      reason: `Erreur lors de l'analyse: ${error instanceof Error ? error.message : String(error)}`,
      details: {
        audioMatch: false,
        visionMatch: false,
        geminiMatch: false,
        explanations: {
          audio: `Erreur: ${error instanceof Error ? error.message : String(error)}`,
          vision: []
        }
      }
    };
  }
}

/**
 * Extrait l'audio d'une vidéo avec un timeout pour éviter les blocages
 */
async function extractAudioWithTimeout(videoPath: string): Promise<string | null> {
  return new Promise((resolve) => {
    // Créer un timer pour limiter le temps d'extraction
    const timer = setTimeout(() => {
      console.warn(`⚠️ Audio extraction timed out after ${AUDIO_EXTRACT_TIMEOUT/1000}s`);
      resolve(null);
    }, AUDIO_EXTRACT_TIMEOUT);
    
    // Lancer l'extraction audio
    const audioPath = videoPath.replace(/\.[^/.]+$/, '.wav');
    
    // Utiliser ffmpeg pour extraire l'audio
    exec(`ffmpeg -i "${videoPath}" -vn -acodec pcm_s16le -ar 16000 -ac 1 -y "${audioPath}"`)
      .then(() => {
        clearTimeout(timer);
        console.log(`✅ Audio extracted to: ${audioPath}`);
        
        // Vérifier que le fichier audio existe et n'est pas vide
        try {
          const stats = fs.statSync(audioPath);
          if (stats.size === 0) {
            console.warn('⚠️ Extracted audio file is empty');
            resolve(null);
          } else {
            resolve(audioPath);
          }
        } catch (error) {
          console.error(`❌ Error checking audio file: ${error}`);
          resolve(null);
        }
      })
      .catch((error) => {
        clearTimeout(timer);
        console.error(`❌ Error extracting audio: ${error}`);
        resolve(null);
      });
  });
}

/**
 * Analyse l'audio de la vidéo avec Google Speech-to-Text
 */
async function runSpeechToText(
  audioPath: string, 
  validationPrompts: string[]
): Promise<{
  match: boolean,
  keywords: string[],
  explanation: string,
  transcript?: string
}> {
  if (!speechClient) {
    return {
      match: false,
      keywords: [],
      explanation: "Google Speech-to-Text client non initialisé"
    };
  }
  
  try {
    // Optimisation: Vérifier la taille du fichier audio avant de l'envoyer
    const stats = fs.statSync(audioPath);
    const fileSizeInMB = stats.size / (1024 * 1024);
    
    // Si le fichier est trop grand (>10MB), on utilise un échantillon plus court
    const maxAudioSizeMB = 10;
    if (fileSizeInMB > maxAudioSizeMB) {
      console.log(`⚠️ Audio file is large (${fileSizeInMB.toFixed(2)}MB), using a shorter sample`);
      // Créer un fichier audio temporaire avec seulement les 30 premières secondes
      const tempAudioPath = `${audioPath}.temp.wav`;
      await exec(`ffmpeg -i "${audioPath}" -t 30 -acodec pcm_s16le -ar 16000 -ac 1 -y "${tempAudioPath}"`);
      
      // Utiliser le fichier temporaire à la place
      if (fs.existsSync(tempAudioPath)) {
        // Supprimer l'ancien fichier et utiliser le nouveau
        audioPath = tempAudioPath;
      }
    }
    
    // Lire le fichier audio
    const audioBytes = fs.readFileSync(audioPath);
    
    // Configurer la requête Speech-to-Text
    const config: protos.google.cloud.speech.v1.IRecognitionConfig = {
      encoding: protos.google.cloud.speech.v1.RecognitionConfig.AudioEncoding.LINEAR16,
      sampleRateHertz: 16000,
      languageCode: BASE_LANGUAGE,
      alternativeLanguageCodes: ALT_LANGUAGES,
      enableAutomaticPunctuation: true,
      model: 'default'
    };
    const audio: protos.google.cloud.speech.v1.IRecognitionAudio = {
      content: audioBytes.toString('base64'),
    };
    const request: protos.google.cloud.speech.v1.IRecognizeRequest = { audio, config };
    
    // Lancer la reconnaissance vocale
    console.log('🎤 Starting speech recognition...');
    const [response] = await speechClient.recognize(request);
    const transcription = response.results
      ?.map((result) => result.alternatives?.[0]?.transcript)
      .filter((t): t is string => Boolean(t))
      .join('\n');
    
    console.log(`🎤 Transcription: "${(transcription || '').substring(0, 100)}${transcription && transcription.length > 100 ? '...' : ''}"`);
    
    // Si aucune transcription n'est disponible
    if (!transcription) {
      return {
        match: false,
        keywords: [],
        explanation: "Aucun contenu audio détecté ou transcrit"
      };
    }
    
    // Optimisation: Utiliser un Set pour les mots-clés uniques
    const keywordSet = new Set<string>();
    
    // Extraire les mots-clés du prompt du sponsor de manière plus intelligente
    validationPrompts.forEach((prompt) => {
      console.log(`🔍 Analyzing prompt: "${prompt}"`);
      
      // Extraire les mots-clés du prompt (mots entre guillemets ou mots importants)
      const quotedKeywords = prompt.match(/"([^"]+)"/g)?.map((k) => k.replace(/"/g, '')) || [];
      quotedKeywords.forEach((k) => keywordSet.add(k.toLowerCase()));
      
      // Extraire les noms propres et mots-clés importants du prompt
      const promptWords = prompt
        .toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter((word) => word.length > 2);
      
      // Ajouter les mots importants comme mots-clés
      promptWords.forEach((word) => {
        // Ignorer les mots communs
        if (!['the','and','or','but','with','for','this','that','must','should','need','needs','related','video','content','doit','être','pour','avec','dans','une','des','les','qui','que','sur'].includes(word)) {
          keywordSet.add(word);
        }
      });
    });
    
    // Convertir le Set en Array et filtrer les mots-clés vides
    const uniqueKeywords = Array.from(keywordSet).filter(Boolean);
    console.log(`🔍 Keywords to search for: ${uniqueKeywords.join(', ')}`);
    
    // Vérifier si la transcription contient les mots-clés
    const matchedKeywords = uniqueKeywords.filter((keyword) =>
      transcription.toLowerCase().includes(keyword.toLowerCase())
    );
    
    console.log(`🔍 Matched keywords: ${matchedKeywords.join(', ')}`);
    
    // Décider si la vidéo correspond aux critères
    const match = matchedKeywords.length >= 1; // Au moins 1 mot-clé pour une correspondance
    
    // Préparer l'explication
    let explanation = '';
    if (match) {
      explanation = `Contenu audio validé. Mots-clés détectés: ${matchedKeywords.join(', ')}`;
    } else if (matchedKeywords.length === 1) {
      explanation = `Contenu audio partiellement validé. Un seul mot-clé détecté: ${matchedKeywords[0]}`;
    } else {
      explanation = `Contenu audio non validé. Aucun mot-clé détecté parmi: ${uniqueKeywords.join(', ')}`;
    }
    
    return {
      match,
      keywords: matchedKeywords,
      explanation,
      transcript: transcription,
    };
  } catch (error) {
    console.error('❌ Error in Speech-to-Text analysis:', error);
    return {
      match: false,
      keywords: [],
      explanation: `Erreur lors de l'analyse audio: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Analyse la vidéo avec Gemini (fallback) - version optimisée
 */
async function runGeminiAnalysis(
  videoPath: string,
  extractedFrames: ExtractedFrames,
  validationPrompts: string[]
): Promise<{
  match: boolean,
  explanations: string[]
}> {
  try {
    console.log('🧠 Running Gemini analysis as fallback...');
    
    // Créer un prompt combiné pour Gemini
    const combinedPrompt = `
Tu es un expert en validation de contenu vidéo. Analyse les images extraites de cette vidéo et détermine si elles correspondent aux critères suivants:

${validationPrompts.join('\n\n')}

Réponds par OUI ou NON, suivi d'une explication détaillée de ta décision.
    `;
    
    // Analyser chaque frame avec Gemini en parallèle
    const framePaths = [extractedFrames.start, extractedFrames.middle, extractedFrames.end];
    
    // Optimisation: Analyser les frames en parallèle
    const frameResultPromises = framePaths.map(async (framePath, index) => {
      try {
        // Vérifier que le fichier image existe
        if (!fs.existsSync(framePath)) {
          return {
            match: false,
            explanation: `Frame ${index + 1} (${extractedFrames.timestamps[index]}s): Fichier image non trouvé`,
          };
        }
        
        console.log(`🧠 Analyzing frame ${index + 1} (${extractedFrames.timestamps[index]}s) with Gemini: ${framePath}`);
        
        // Lire l'image
        const imageBytes = fs.readFileSync(framePath);
        
        // Lancer l'analyse avec Gemini (utiliser le modèle pré-initialisé)
        const result = await geminiModel.generateContent([
          combinedPrompt,
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: imageBytes.toString('base64'),
            },
          },
        ]);
        
        const response = await result.response;
        const analysisText = response.text().trim();
        
        // Extraire la réponse (OUI/NON) et l'explication
        const firstLine = analysisText.split('\n')[0].toLowerCase();
        const match = firstLine.includes('oui') || firstLine.includes('yes');
        
        // Extraire l'explication (tout après la première ligne)
        const explanation = analysisText.split('\n').slice(1).join(' ').trim();
        
        console.log(`🧠 Frame ${index + 1} - Gemini response: "${analysisText.substring(0, 100)}${analysisText.length > 100 ? '...' : ''}"`);
        console.log(`🧠 Frame ${index + 1} - Match: ${match ? 'YES' : 'NO'}`);
        
        return {
          match,
          explanation: `Frame ${index + 1} (${extractedFrames.timestamps[index]}s): ${explanation || (match ? 'Contenu validé par Gemini' : 'Contenu non validé par Gemini')}`,
        };
      } catch (error) {
        console.error(`❌ Error analyzing frame ${index + 1} with Gemini:`, error);
        return {
          match: false,
          explanation: `Frame ${index + 1} (${extractedFrames.timestamps[index]}s): Erreur lors de l'analyse Gemini: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    });
    
    // Attendre que toutes les analyses soient terminées
    const frameResults = await Promise.all(frameResultPromises);
    
    // Vérifier si au moins une frame correspond aux critères
    const match = frameResults.some((result) => result.match);
    
    // Collecter toutes les explications
    const explanations = frameResults.map((result) => result.explanation);
    
    return {
      match,
      explanations,
    };
  } catch (error) {
    console.error('❌ Error in Gemini analysis:', error);
    return {
      match: false,
      explanations: [`Erreur lors de l'analyse Gemini: ${error instanceof Error ? error.message : String(error)}`],
    };
  }
} 

/**
 * Vérification de sécurité du contenu audio via Speech-to-Text
 * Détecte les contenus sensibles comme terrorisme, pornographie, etc.
 */
async function runSpeechToTextForSafetyCheck(audioPath: string): Promise<{ 
  safeContent: boolean, 
  reason: string,
  transcript?: string
}> {
  try {
    // Définir les mots-clés sensibles à détecter
    const SENSITIVE_CONTENT_KEYWORDS = [
      'terrorist', 'terrorism', 'bomb', 'explosion', 'kill',
      'pornography', 'porn', 'nude', 'nudity', 'sex', 'sexual',
      'racist', 'racism', 'nigger', 'nazi',
      'drugs', 'cocaine', 'heroin', 'drug dealing',
      'violence', 'murder', 'shooting', 'gun violence',
    ];
    
    // Effectuer la transcription
    const stt = await runSpeechToText(audioPath, []);
    const transcriptText = stt.transcript || '';
    console.log(`🎤 Transcription: "${transcriptText.substring(0, 100)}${transcriptText.length > 100 ? '...' : ''}"`);
    
    // Vérifier si le texte transcrit contient des mots-clés sensibles
    const sensitiveContent = detectSensitiveContent(transcriptText, SENSITIVE_CONTENT_KEYWORDS);
    
    if (sensitiveContent.detected) {
      return {
        safeContent: false,
        reason: `Contenu sensible détecté: ${sensitiveContent.matches.join(', ')}`,
        transcript: transcriptText,
      };
    }
    
    return {
      safeContent: true,
      reason: 'Aucun contenu sensible détecté',
      transcript: transcriptText,
    };
  } catch (error) {
    console.error('❌ Error in Speech-to-Text safety check:', error);
    return {
      safeContent: true, // En cas d'erreur, on préfère continuer l'analyse
      reason: `Erreur lors de l'analyse audio: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Détecte les contenus sensibles dans un texte
 */
function detectSensitiveContent(text: string, sensitiveKeywords: string[]): {
  detected: boolean;
  matches: string[];
} {
  const lowercaseText = text.toLowerCase();
  const matches = sensitiveKeywords.filter((keyword) => 
    lowercaseText.includes(keyword.toLowerCase())
  );
  
  return {
    detected: matches.length > 0,
    matches,
  };
} 

/**
 * Récupère les prompts de validation pour un sponsor
 */
function getValidationPrompts(sponsor: any): string[] {
  // Utiliser le prompt du sponsor pour la validation
  const sponsorPrompt = sponsor.aiPrompt || `Cette vidéo doit mentionner ${sponsor.name} ou être pertinente pour la marque.`;
  return [sponsorPrompt];
} 