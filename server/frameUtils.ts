import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { spawn } from 'child_process';
import { v4 as uuidv4 } from 'uuid';
import { 
  resolveLocalVideoPath, 
  isHttpUrl,
  downloadVideoToTemp,
  fileExists 
} from './utils/resolveLocalVideoPath.js';

const mkdir = promisify(fs.mkdir);
const exists = promisify(fs.exists);

export interface ExtractedFrame {
  path: string;
  timestamp: number; // seconds
  position: string; // "start", "middle", "end", "random"
}

interface VideoInfo {
  duration: number;
  width: number;
  height: number;
  framerate: number;
}

/**
 * Extract frames from a video file
 * @param pathOrUrl Path or URL to the video file
 * @param outputDir Directory to save extracted frames (will be created if it doesn't exist)
 * @param options Options for frame extraction
 * @returns Array of extracted frame objects
 */
export async function extractFrames(
  pathOrUrl: string,
  outputDir?: string,
  options: {
    count?: number;
    extractRandomFrame?: boolean;
  } = {}
): Promise<ExtractedFrame[]> {
  // Set default options
  const count = options.count || 3;
  const extractRandomFrame = options.extractRandomFrame !== false;
  let videoPath = pathOrUrl;
  let downloadedFile: string | null = null;

  try {
    // Résoudre le chemin ou télécharger l'URL
    if (isHttpUrl(pathOrUrl)) {
      console.log(`🌐 Need to download HTTP URL: ${pathOrUrl}`);
      videoPath = await downloadVideoToTemp(pathOrUrl);
      downloadedFile = videoPath;
    } else {
      videoPath = resolveLocalVideoPath(pathOrUrl);
      
      // Vérifier que le fichier existe
      if (!fileExists(videoPath)) {
        throw new Error(`Video file not found at ${videoPath}`);
      }
    }

    console.log(`🎞️ Extracting ${count} frames from video: ${videoPath}`);
    
    // Get video info first
    const videoInfo = await getVideoInfo(videoPath);
    console.log(`📊 Video info: ${videoInfo.duration}s, ${videoInfo.width}x${videoInfo.height}, ${videoInfo.framerate}fps`);

    // Create output directory if needed
    const frameDir = outputDir || path.join(path.dirname(videoPath), 'frames');
    if (!(await exists(frameDir))) {
      await mkdir(frameDir, { recursive: true });
    }

    // Calculate timestamps for frames
    const timestamps = [];
    
    // First frame at ~5% of duration
    timestamps.push({
      time: videoInfo.duration * 0.05,
      position: "start"
    });
    
    // Middle frame at ~50% of duration
    timestamps.push({
      time: videoInfo.duration * 0.5,
      position: "middle"
    });
    
    // End frame at ~95% of duration
    timestamps.push({
      time: videoInfo.duration * 0.95,
      position: "end"
    });

    // Add a random frame if requested and the video is longer than 60 seconds
    if (extractRandomFrame && videoInfo.duration > 60) {
      // Random timestamp between 20% and 80% of duration
      const randomTime = videoInfo.duration * (0.2 + Math.random() * 0.6);
      timestamps.push({
        time: randomTime,
        position: "random"
      });
    }

    // Extract frames at calculated timestamps
    const frames: ExtractedFrame[] = [];
    for (const timestamp of timestamps) {
      const frameId = uuidv4().substring(0, 8);
      const outputPath = path.join(frameDir, `frame_${frameId}_${timestamp.position}.jpg`);
      
      await extractFrameAt(videoPath, outputPath, timestamp.time);
      
      frames.push({
        path: outputPath,
        timestamp: timestamp.time,
        position: timestamp.position
      });
      
      console.log(`✅ Extracted ${timestamp.position} frame at ${timestamp.time.toFixed(2)}s: ${outputPath}`);
    }

    // Si on a téléchargé un fichier temporaire, l'ajouter à la liste des fichiers à nettoyer
    if (downloadedFile) {
      scheduleCleanup([downloadedFile], 5); // nettoyer après 5 minutes
    }

    return frames;
  } catch (error) {
    console.error('❌ Error extracting frames:', error);
    throw error;
  }
}

/**
 * Extract audio from a video file
 * @param pathOrUrl Path or URL to the video file
 * @param outputPath Path to save the extracted audio (WAV format)
 * @returns Path to the extracted audio file
 */
export async function extractAudio(
  pathOrUrl: string,
  outputPath?: string
): Promise<string> {
  let videoPath = pathOrUrl;
  let downloadedFile: string | null = null;

  try {
    // Résoudre le chemin ou télécharger l'URL
    if (isHttpUrl(pathOrUrl)) {
      console.log(`🌐 Need to download HTTP URL for audio extraction: ${pathOrUrl}`);
      videoPath = await downloadVideoToTemp(pathOrUrl);
      downloadedFile = videoPath;
    } else {
      videoPath = resolveLocalVideoPath(pathOrUrl);
      
      // Vérifier que le fichier existe
      if (!fileExists(videoPath)) {
        throw new Error(`Video file not found at ${videoPath}`);
      }
    }

    // Create default output path if not provided
    const audioPath = outputPath || `${videoPath.replace(/\.[^/.]+$/, '')}_audio.wav`;
    
    console.log(`🎵 Extracting audio from video: ${videoPath}`);
    console.log(`🎵 Output path: ${audioPath}`);

    // Use FFmpeg to extract audio
    await new Promise<void>((resolve, reject) => {
      const ffmpeg = spawn('ffmpeg', [
        '-i', videoPath,
        '-vn',           // No video
        '-acodec', 'pcm_s16le', // PCM format (best for STT)
        '-ar', '16000',  // 16kHz sample rate
        '-ac', '1',      // Mono
        '-y',            // Overwrite existing file
        audioPath
      ]);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          console.log(`✅ Audio extraction complete: ${audioPath}`);
          resolve();
        } else {
          reject(new Error(`FFmpeg process exited with code ${code}`));
        }
      });

      ffmpeg.stderr.on('data', (data) => {
        // FFmpeg outputs info to stderr, we just ignore it
      });

      ffmpeg.on('error', (err) => {
        reject(new Error(`Failed to start FFmpeg process: ${err.message}`));
      });
    });

    // Si on a téléchargé un fichier temporaire, l'ajouter à la liste des fichiers à nettoyer
    if (downloadedFile) {
      scheduleCleanup([downloadedFile], 5); // nettoyer après 5 minutes
    }

    return audioPath;
  } catch (error) {
    console.error('❌ Error extracting audio:', error);
    throw error;
  }
}

/**
 * Extract a single frame at a specific timestamp
 * @param videoPath Path to the video file
 * @param outputPath Path to save the extracted frame
 * @param timestamp Timestamp in seconds
 */
async function extractFrameAt(videoPath: string, outputPath: string, timestamp: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    // Vérifier que le fichier existe
    if (!fileExists(videoPath)) {
      reject(new Error(`Video file not found at ${videoPath}`));
      return;
    }

    const ffmpeg = spawn('ffmpeg', [
      '-ss', timestamp.toString(),
      '-i', videoPath,
      '-vframes', '1',
      '-q:v', '2', // High quality
      '-y', // Overwrite output file
      outputPath
    ]);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg process exited with code ${code}`));
      }
    });

    ffmpeg.stderr.on('data', (data) => {
      // FFmpeg outputs info to stderr, we just ignore it
    });

    ffmpeg.on('error', (err) => {
      reject(new Error(`Failed to start FFmpeg process: ${err.message}`));
    });
  });
}

/**
 * Get information about a video file
 * @param videoPath Path to the video file
 * @returns Video information (duration, width, height, framerate)
 */
async function getVideoInfo(videoPath: string): Promise<VideoInfo> {
  return new Promise<VideoInfo>((resolve, reject) => {
    // Vérifier que le fichier existe
    if (!fileExists(videoPath)) {
      reject(new Error(`Video file not found at ${videoPath}`));
      return;
    }

    console.log(`🎥 Getting video info with FFprobe from: ${videoPath}`);

    const ffprobe = spawn('ffprobe', [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height,r_frame_rate,duration',
      '-of', 'json',
      videoPath
    ]);

    let stdout = '';
    
    ffprobe.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    ffprobe.on('close', (code) => {
      if (code === 0) {
        try {
          const info = JSON.parse(stdout);
          const stream = info.streams[0];
          
          // Parse framerate which is returned as a fraction like "30000/1001"
          const framerateParts = stream.r_frame_rate.split('/');
          const framerate = parseFloat(framerateParts[0]) / parseFloat(framerateParts[1]);
          
          resolve({
            width: parseInt(stream.width),
            height: parseInt(stream.height),
            framerate,
            duration: parseFloat(stream.duration || info.format?.duration || '0')
          });
        } catch (e: unknown) {
          const errorMessage = e instanceof Error ? e.message : String(e);
          reject(new Error(`Failed to parse FFprobe output: ${errorMessage}`));
        }
      } else {
        reject(new Error(`FFprobe process exited with code ${code}`));
      }
    });

    ffprobe.stderr.on('data', (data) => {
      // FFprobe may output errors to stderr
      console.error(`FFprobe stderr: ${data}`);
    });

    ffprobe.on('error', (err) => {
      reject(new Error(`Failed to start FFprobe process: ${err.message}`));
    });
  });
}

/**
 * Schedule cleanup of temporary files
 * @param files Array of file paths to clean up
 * @param delayMinutes Delay in minutes before cleanup
 */
export function scheduleCleanup(files: string[], delayMinutes: number = 5): void {
  console.log(`🧹 Scheduling cleanup of ${files.length} files in ${delayMinutes} minutes`);
  
  setTimeout(() => {
    console.log(`🧹 Starting cleanup of ${files.length} files`);
    
    for (const file of files) {
      try {
        if (fs.existsSync(file)) {
          fs.unlinkSync(file);
          console.log(`✅ Deleted: ${file}`);
        }
      } catch (err) {
        console.error(`❌ Error deleting ${file}:`, err);
      }
    }
    
    console.log(`🧹 Cleanup completed`);
  }, delayMinutes * 60 * 1000);
} 