import { SpeechClient } from '@google-cloud/speech';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { scheduleCleanup } from './frameUtils.js';
import { 
  resolveLocalVideoPath, 
  isHttpUrl,
  downloadVideoToTemp,
  fileExists 
} from './utils/resolveLocalVideoPath.js';

const readFile = promisify(fs.readFile);

/**
 * Result of speech-to-text processing
 */
export interface TranscriptionResult {
  text: string;            // Full transcript text
  language: string;        // Detected language code
  confidence: number;      // Overall confidence score
  chunks?: {               // Optional chunks for long transcriptions
    text: string;          // Text of this chunk
    summary?: string;      // Optional summary of this chunk
    startTime?: number;    // Start time in seconds
    endTime?: number;      // End time in seconds
  }[];
}

/**
 * Options for speech-to-text processing
 */
interface STTOptions {
  language?: string;       // Language code (default: auto-detect)
  maxAlternatives?: number;// Max number of alternatives to return (default: 1)
  enableWordTimeOffsets?: boolean; // Include timestamps for words (default: false)
  splitLongTranscripts?: boolean;  // Split long transcripts into chunks (default: true)
  maxChunkLength?: number; // Max characters per chunk (default: 2000)
}

/**
 * Process audio with Google Speech-to-Text
 * @param audioPathOrUrl Path or URL to audio file (WAV, FLAC, etc.)
 * @param options STT options
 * @returns Transcription result
 */
export async function transcribeAudio(
  audioPathOrUrl: string, 
  options: STTOptions = {}
): Promise<TranscriptionResult> {
  let audioPath = audioPathOrUrl;
  let downloadedFile: string | null = null;
  let filesToCleanup: string[] = [];

  try {
    // Resolve path or download URL
    if (isHttpUrl(audioPathOrUrl)) {
      console.log(`🌐 Need to download HTTP URL for transcription: ${audioPathOrUrl}`);
      audioPath = await downloadVideoToTemp(audioPathOrUrl);
      downloadedFile = audioPath;
      filesToCleanup.push(audioPath);
    } else {
      audioPath = resolveLocalVideoPath(audioPathOrUrl);
      
      // Verify file exists
      if (!fileExists(audioPath)) {
        throw new Error(`Audio file not found at ${audioPath}`);
      }
    }

    console.log(`🔊 Transcribing audio with absolute path: ${audioPath}`);
    
    // Create speech client
    const client = new SpeechClient();

    // Read the audio file
    const audioContent = await readFile(audioPath);
    
    // Configure request
    const request = {
      audio: {
        content: audioContent.toString('base64'),
      },
      config: {
        encoding: 'LINEAR16' as const,
        sampleRateHertz: 16000,
        languageCode: options.language || 'en-US',
        enableAutomaticPunctuation: true,
        maxAlternatives: options.maxAlternatives || 1,
        enableWordTimeOffsets: options.enableWordTimeOffsets || false,
      },
    };

    console.log(`🔄 Starting transcription of ${path.basename(audioPath)}`);
    const startTime = Date.now();
    
    // Perform the transcription
    const [response] = await client.recognize(request);
    
    const duration = (Date.now() - startTime) / 1000;
    console.log(`✅ Transcription completed in ${duration.toFixed(2)}s`);
    
    // Process results
    const transcription = response.results
      ?.map(result => result.alternatives?.[0]?.transcript || '')
      .join(' ') || '';
    
    // Get language and confidence
    const language = response.results?.[0]?.languageCode || options.language || 'en-US';
    const confidence = response.results?.[0]?.alternatives?.[0]?.confidence || 0;
    
    console.log(`📝 Transcription: ${transcription.length} characters, language: ${language}, confidence: ${confidence.toFixed(2)}`);
    
    // Create result object
    const result: TranscriptionResult = {
      text: transcription,
      language,
      confidence,
    };
    
    // Split long transcriptions if requested
    if (options.splitLongTranscripts !== false && transcription.length > (options.maxChunkLength || 2000)) {
      result.chunks = splitTranscript(transcription, options.maxChunkLength || 2000);
      console.log(`📄 Split transcript into ${result.chunks.length} chunks`);
    }
    
    // Schedule cleanup of temporary files
    if (filesToCleanup.length > 0) {
      console.log(`🧹 Scheduling cleanup of ${filesToCleanup.length} files in 5 minutes`);
      scheduleCleanup(filesToCleanup, 5);
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error transcribing audio:', error);
    throw error;
  }
}

/**
 * Split a long transcript into smaller chunks
 * @param transcript Full transcript text
 * @param maxLength Maximum chunk length in characters
 * @returns Array of transcript chunks
 */
function splitTranscript(
  transcript: string,
  maxLength: number = 2000
): { text: string; summary?: string }[] {
  if (transcript.length <= maxLength) {
    return [{ text: transcript }];
  }
  
  // Split by sentences for more natural chunks
  const sentences = transcript.split(/(?<=[.!?])\s+/);
  const chunks: { text: string; summary?: string }[] = [];
  let currentChunk = '';
  
  for (const sentence of sentences) {
    // If adding this sentence would exceed max length and we already have content,
    // finish the current chunk and start a new one
    if (currentChunk.length + sentence.length > maxLength && currentChunk.length > 0) {
      chunks.push({ text: currentChunk.trim() });
      currentChunk = sentence;
    } else {
      // Add to current chunk
      currentChunk += (currentChunk ? ' ' : '') + sentence;
    }
  }
  
  // Add the last chunk if not empty
  if (currentChunk.trim().length > 0) {
    chunks.push({ text: currentChunk.trim() });
  }
  
  return chunks;
}

/**
 * Generate a summary of a transcript
 * Not implemented here - would typically use an LLM
 */
export async function summarizeTranscript(
  transcript: string,
  maxLength: number = 500
): Promise<string> {
  // This would typically call an LLM API for summarization
  // For now, we'll just return a truncated version of the transcript
  console.log(`📝 Would summarize transcript (${transcript.length} chars)`);
  return transcript.length > maxLength
    ? transcript.substring(0, maxLength - 3) + '...'
    : transcript;
}

/**
 * Compact result from Speech-to-Text processing
 * Contains important information for AI analysis
 */
export interface CompactSTTResult {
  topNGrams: string[];      // Top n-grams/keywords
  snippets: {              // Key snippets of speech
    text: string;
    startTime: number;
    endTime: number;
  }[];
  hardBlockFlags: string[]; // Potential content flags
}

/**
 * Process audio and return compact results for AI analysis
 * @param audioPath Path to audio file
 * @returns Compact STT results
 */
export async function compactSpeechToText(audioPath: string): Promise<CompactSTTResult> {
  try {
    // Transcribe audio with word time offsets
    const transcription = await transcribeAudio(audioPath, {
      enableWordTimeOffsets: true,
      maxAlternatives: 1
    });
    
    // Create a simple result with the full transcript text
    const result: CompactSTTResult = {
      topNGrams: extractTopNGrams(transcription.text),
      snippets: [{
        text: transcription.text,
        startTime: 0,
        endTime: 60 // Placeholder
      }],
      hardBlockFlags: detectHardBlockFlags(transcription.text)
    };
    
    return result;
  } catch (error) {
    console.error("Error in compactSpeechToText:", error);
    return {
      topNGrams: [],
      snippets: [],
      hardBlockFlags: []
    };
  }
}

/**
 * Extract top n-grams from transcript
 * @param transcript Full transcript text
 * @returns Array of top n-grams
 */
function extractTopNGrams(transcript: string): string[] {
  // Simple implementation - in production would use proper NLP
  const words = transcript.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const wordCounts = new Map<string, number>();
  
  for (const word of words) {
    wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
  }
  
  return Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(entry => entry[0]);
}

/**
 * Detect potential hard block flags from transcript
 * @param transcript Full transcript text
 * @returns Array of detected flags
 */
function detectHardBlockFlags(transcript: string): string[] {
  const hardBlockKeywords = {
    'terrorism': ['terrorist', 'terrorism', 'bomb', 'attack people'],
    'hate_speech': ['hate', 'racial slur', 'kill them all'],
    'sexual_minors': ['underage', 'child sexual', 'kids sexy'],
    'drugs': ['buy cocaine', 'sell drugs', 'get high'],
    'weapons': ['buy guns illegally', 'weapons dealer'],
    'gambling': ['gambling addiction', 'bet your house']
  };
  
  const flags: string[] = [];
  const lowerTranscript = transcript.toLowerCase();
  
  for (const [category, keywords] of Object.entries(hardBlockKeywords)) {
    if (keywords.some(keyword => lowerTranscript.includes(keyword))) {
      flags.push(category);
    }
  }
  
  return flags;
} 