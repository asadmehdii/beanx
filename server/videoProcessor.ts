import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import axios from 'axios';
import { uploadToS3 } from './s3.js';
import { execSync } from 'child_process';
import { ffmpegProcessor } from './ffmpeg.js';
import { spawn } from 'child_process';
import { addGifOverlayWithRestart } from './ffmpeg-gif-restart.js';
import { scheduleArtifactCleanup } from './utils/cleanup.js';

export interface VideoOverlayData {
  brandId: number;
  customPositioning?: boolean;
  overlayX?: number | null;
  overlayY?: number | null;
  position?: string | null;
  size?: number | null;
  overlayPath?: string; // Added for GIF overlay
  brand?: {
    name: string;
    overlayGifUrl?: string;
  };
}

export interface ExtractedFrames {
  start: string;
  middle: string;
  end: string;
  timestamps: number[];
}

const mkdir = promisify(fs.mkdir);
const writeFile = promisify(fs.writeFile);
const fsExists = promisify(fs.exists);

// Fonction pour extraire des frames de la vidéo pour l'analyse IA
export async function extractFramesForAnalysis(videoPath: string, processedFilename: string): Promise<ExtractedFrames | undefined> {
  console.log('🖼️ Extracting frames for AI analysis...');
  
  // Créer le dossier pour les frames
  const framesDir = path.join(process.cwd(), 'uploads', 'processed');
  await mkdir(framesDir, { recursive: true });
  
  try {
    // Obtenir la durée de la vidéo
    const duration = await ffmpegProcessor.getVideoDuration(videoPath);
    console.log(`📏 Video duration: ${duration} seconds`);
    
    // Calculer les timestamps pour les frames
    // - 2 secondes après le début
    // - au milieu de la vidéo
    // - 2 secondes avant la fin
    const startTime = Math.min(2, duration * 0.1); // 2 secondes ou 10% si vidéo très courte
    const middleTime = duration / 2;
    const endTime = Math.max(duration - 2, duration * 0.9); // 2 secondes avant la fin ou 90% si vidéo très courte
    
    const timestamps = [startTime, middleTime, endTime];
    console.log(`🕒 Frame timestamps: ${timestamps.join(', ')} seconds`);
    
    // Noms des fichiers de sortie
    const startFrame = path.join(framesDir, `${processedFilename}_frame_start.jpg`);
    const middleFrame = path.join(framesDir, `${processedFilename}_frame_middle.jpg`);
    const endFrame = path.join(framesDir, `${processedFilename}_frame_end.jpg`);
    
    // Extraire les frames avec gestion d'erreur pour chaque frame
    const extractedFrames = {
      start: startFrame,
      middle: middleFrame,
      end: endFrame,
      timestamps: timestamps
    };
    
    // Optimisation: Extraire les frames en parallèle
    const extractionPromises = [
      // Extraire la frame de début
      ffmpegProcessor.extractFrame(videoPath, startTime, startFrame)
        .then(() => 'start')
        .catch((error: any) => {
          console.error('❌ Error extracting start frame:', error);
          return null;
        }),
      
      // Extraire la frame du milieu
      ffmpegProcessor.extractFrame(videoPath, middleTime, middleFrame)
        .then(() => 'middle')
        .catch((error: any) => {
          console.error('❌ Error extracting middle frame:', error);
          return null;
        }),
      
      // Extraire la frame de fin
      ffmpegProcessor.extractFrame(videoPath, endTime, endFrame)
        .then(() => 'end')
        .catch((error: any) => {
          console.error('❌ Error extracting end frame:', error);
          return null;
        })
    ];
    
    // Attendre que toutes les extractions soient terminées
    const successfulFrames = (await Promise.all(extractionPromises)).filter(Boolean);
    
    // Si aucune frame n'a été extraite avec succès, retourner undefined
    if (successfulFrames.length === 0) {
      console.error('❌ No frames were extracted successfully');
      return undefined;
    }
    
    console.log(`✅ Successfully extracted ${successfulFrames.length}/3 frames`);
    return extractedFrames;
  } catch (error) {
    console.error('❌ Error extracting frames:', error);
    return undefined;
  }
}

export async function downloadImage(url: string): Promise<string> {
  const imageDir = path.join(process.cwd(), 'uploads', 'temp');
  await mkdir(imageDir, { recursive: true });

  const ext = path.extname(new URL(url).pathname) || '.png';
  const fileName = `overlay-${Date.now()}${ext}`;
  const filePath = path.join(imageDir, fileName);

  const response = await axios({ method: 'GET', url, responseType: 'arraybuffer' });
  await writeFile(filePath, response.data);
  return filePath;
}

// Fonction pour convertir MOV en MP4
async function convertMovToMp4(inputPath: string): Promise<string> {
  console.log('🔄 Converting MOV to MP4 first...');
  
  const tempDir = path.join(process.cwd(), 'uploads', 'temp');
  await mkdir(tempDir, { recursive: true });
  
  const timestamp = Date.now();
  const outputPath = path.join(tempDir, `converted-${timestamp}.mp4`);
  
  try {
    await ffmpegProcessor.convertMovToMp4(inputPath, outputPath);
    console.log('✅ MOV to MP4 conversion complete');
    return outputPath;
  } catch (error) {
    console.error('❌ FFmpeg conversion error:', error);
    throw error;
  }
}

/**
 * Prépare et optimise un logo pour l'overlay ultra-rapide
 * Redimensionne à 120x120px en RGBA et cache le résultat
 */
async function prepareOptimizedOverlay(originalImagePath: string): Promise<string> {
  // Vérifier que le fichier d'entrée existe
  if (!fs.existsSync(originalImagePath)) {
    throw new Error(`Input overlay file not found: ${originalImagePath}`);
  }
  
  // Pour les GIFs, on retourne simplement le chemin d'origine sans optimisation
  if (originalImagePath.toLowerCase().endsWith('.gif')) {
    console.log('✅ Using original GIF without optimization:', originalImagePath);
    return originalImagePath;
  }
  
  const timestamp = Date.now();
  const outputPath = path.join(process.cwd(), 'uploads', 'temp', `optimized-overlay-${timestamp}.png`);
  
  // Créer le dossier temp si nécessaire
  const tempDir = path.dirname(outputPath);
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  
  console.log('🚀 Optimizing overlay for ultra-fast processing...');
  
  return new Promise((resolve, reject) => {
    // Commande FFmpeg ultra-optimisée pour préparer le logo
    const ffmpegProcess = spawn('ffmpeg', [
      '-y', // Overwrite output files
      '-i', originalImagePath,
      '-vf', 'scale=120:120:force_original_aspect_ratio=decrease,pad=120:120:(ow-iw)/2:(oh-ih)/2:color=black@0,format=rgba', // Redimensionner à 120x120 avec padding transparent
      '-pix_fmt', 'rgba',
      '-compression_level', '1', // PNG compression rapide
      outputPath
    ]);
    
    let errorOutput = '';
    
    ffmpegProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });
    
    ffmpegProcess.on('close', (code) => {
      if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
        console.log('✅ Overlay optimized for ultra-fast processing:', outputPath);
        resolve(outputPath);
      } else {
        console.log('⚠️ Failed to optimize overlay, using original:', originalImagePath);
        resolve(originalImagePath); // Retourner l'original en cas d'échec
      }
    });
    
    ffmpegProcess.on('error', (err) => {
      console.log('⚠️ FFmpeg process error, using original overlay');
      resolve(originalImagePath); // Retourner l'original en cas d'erreur
    });
  });
}

// Fonction pour vérifier et convertir l'image overlay si nécessaire
async function prepareOverlayImage(imagePath: string): Promise<string> {
  console.log('🖼️ Preparing overlay image:', imagePath);
  
  // Vérifier que le fichier existe
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Overlay image file not found: ${imagePath}`);
  }
  
  // Vérifier que le fichier n'est pas vide
  const stats = fs.statSync(imagePath);
  if (stats.size === 0) {
    throw new Error(`Overlay image file is empty: ${imagePath}`);
  }
  
  const tempDir = path.join(process.cwd(), 'uploads', 'temp');
  await mkdir(tempDir, { recursive: true });
  
  const timestamp = Date.now();
  const outputPath = path.join(tempDir, `overlay-${timestamp}.png`);
  
  try {
    // Utiliser une commande ffmpeg simple pour vérifier si l'image est valide
    try {
      console.log(`🔍 Checking image validity: ${imagePath}`);
      await new Promise<void>((resolve, reject) => {
        const checkProcess = spawn('ffprobe', [
          '-v', 'error',
          '-select_streams', 'v:0',
          '-show_entries', 'stream=width,height,codec_name',
          '-of', 'json',
          imagePath
        ]);
        
        let outputData = '';
        let errorData = '';
        
        checkProcess.stdout.on('data', (data) => {
          outputData += data.toString();
        });
        
        checkProcess.stderr.on('data', (data) => {
          errorData += data.toString();
        });
        
        checkProcess.on('close', (code) => {
          if (code === 0) {
            try {
              const info = JSON.parse(outputData);
              console.log('🔍 Image info:', info);
              resolve();
            } catch (e: unknown) {
              const errorMessage = e instanceof Error ? e.message : String(e);
              reject(new Error(`Failed to parse image info: ${errorMessage}`));
            }
          } else {
            reject(new Error(`Image validation failed with code ${code}: ${errorData}`));
          }
        });
      });
    } catch (error: unknown) {
      console.error('❌ Image validation error:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Invalid image file: ${errorMessage}`);
    }
    
    // Convertir l'image en PNG RGBA pour assurer la compatibilité
    console.log('🔄 Converting overlay image to RGBA PNG format...');
    
    return new Promise((resolve, reject) => {
      const ffmpegProcess = spawn('ffmpeg', [
        '-y', // Overwrite output files without asking
        '-i', imagePath,
        '-vf', 'format=rgba',
        '-pix_fmt', 'rgba',
        outputPath
      ]);
      
      let errorOutput = '';
      
      ffmpegProcess.stderr.on('data', (data) => {
        const output = data.toString();
        errorOutput += output;
        console.log('🔄 Overlay conversion:', output);
      });
      
      ffmpegProcess.on('close', (code) => {
        if (code === 0) {
          // Vérifier que le fichier de sortie existe et n'est pas vide
          if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
            console.log('✅ Overlay image prepared successfully:', outputPath);
            resolve(outputPath);
          } else {
            reject(new Error('Output file is missing or empty'));
          }
        } else {
          console.error('❌ Failed to prepare overlay image, code:', code);
          console.error('❌ Error output:', errorOutput);
          reject(new Error(`Failed to prepare overlay image, exit code: ${code}`));
        }
      });
      
      ffmpegProcess.on('error', (err) => {
        console.error('❌ FFmpeg process error:', err);
        reject(err);
      });
    });
  } catch (error) {
    console.error('❌ Error preparing overlay image:', error);
    
    // En cas d'échec, essayer d'utiliser un logo de secours
    console.log('⚠️ Attempting to use fallback logo...');
    const fallbackLogo = path.join(process.cwd(), 'public', 'beanx-logo.png');
    
    if (fs.existsSync(fallbackLogo)) {
      console.log('✅ Using fallback logo:', fallbackLogo);
      return fallbackLogo;
    }
    
    throw error;
  }
}

// Modifier la signature de la fonction pour inclure s3Url
export async function processVideoWithOverlay(
  videoPath: string,
  overlayData: VideoOverlayData
): Promise<{ 
  processedVideoPath: string, 
  s3Url: string | null,
  extractedFrames?: ExtractedFrames 
}> {
  console.log('🎞️ Starting video processing with FFmpeg...');

  // Vérifier si les fichiers d'entrée existent
  if (!fs.existsSync(videoPath)) {
    console.error(`❌ Input video file not found: ${videoPath}`);
    throw new Error(`Input video file not found: ${videoPath}`);
  }

  // Vérifier si un overlay est disponible
  const hasOverlay = overlayData.overlayPath || (overlayData.brand?.overlayGifUrl);
  if (!hasOverlay) {
    console.log(`ℹ️ No overlay available for brand ID ${overlayData.brandId}. Returning original video.`);
    return {
      processedVideoPath: videoPath,
      s3Url: null
    };
  }

  // Vérifier si le fichier d'overlay existe
  let overlayExists = false;
  if (overlayData.overlayPath) {
    overlayExists = fs.existsSync(overlayData.overlayPath);
  } else if (overlayData.brand?.overlayGifUrl) {
    const gifPath = path.join(process.cwd(), overlayData.brand.overlayGifUrl.replace(/^\//, ''));
    overlayExists = fs.existsSync(gifPath);
  }

  if (!overlayExists) {
    console.error(`❌ Overlay file not found: ${overlayData.overlayPath || overlayData.brand?.overlayGifUrl}`);
    return {
      processedVideoPath: videoPath,
      s3Url: null
    };
  }

  try {
    const versionInfo = execSync('ffmpeg -version').toString();
    console.log("🎬 FFmpeg Version:\n", versionInfo.split('\n')[0]);
  } catch (err) {
    console.error("❌ Couldn't run `ffmpeg -version`:", err);
    return {
      processedVideoPath: videoPath,
      s3Url: null
    };
  }

  // Vérifier si c'est un fichier MOV
  let processVideoPath = videoPath;
  let tempConvertedPath = '';
  
  if (path.extname(videoPath).toLowerCase() === '.mov') {
    try {
      // Convertir d'abord en MP4
      tempConvertedPath = await convertMovToMp4(videoPath);
      processVideoPath = tempConvertedPath;
      console.log('🎬 Using converted MP4 file:', processVideoPath);
    } catch (err) {
      console.error('❌ Failed to convert MOV to MP4:', err);
      console.log('⚠️ Continuing with original MOV file');
      // Continuer avec le fichier MOV original au lieu d'échouer
      processVideoPath = videoPath;
    }
  }

  // Create a temporary directory for processing
  const tempDir = path.join(process.cwd(), 'uploads', 'temp');
  await mkdir(tempDir, { recursive: true });

  // Use shorter paths for processing
  const timestamp = Date.now();
  const tempVideoPath = path.join(tempDir, `in-${timestamp}.mp4`);
  
  // Prioritoriser l'overlay GIF du sponsor
  let overlaySource = overlayData.overlayPath;
  let isGifOverlay = false;
  
  // Si le sponsor a un overlay GIF, l'utiliser en priorité
  if (overlayData.brand?.overlayGifUrl) {
    const gifPath = path.join(process.cwd(), overlayData.brand.overlayGifUrl.replace(/^\//, ''));
    if (await fsExists(gifPath)) {
      overlaySource = gifPath;
      isGifOverlay = true;
      console.log(`🎬 Utilisation de l'overlay GIF du sponsor: ${gifPath}`);
    } else {
      console.warn(`⚠️ Overlay GIF introuvable: ${gifPath}, retour à la vidéo originale`);
      return {
        processedVideoPath: videoPath,
        s3Url: null
      };
    }
  } else if (overlayData.overlayPath) {
    console.log(`🎬 Utilisation de l'overlay standard: ${overlayData.overlayPath}`);
  } else {
    console.log(`🎬 Pas d'overlay disponible pour ce sponsor, retour à la vidéo originale`);
    return {
      processedVideoPath: videoPath,
      s3Url: null
    };
  }

  let tempOptimizedOverlay = overlaySource;

  // Préparer l'image d'overlay optimisée pour ultra-performance
  try {
    if (isGifOverlay) {
      // Pour l'overlay GIF, on utilise la fonction prepareOptimizedOverlay
      // qui redimensionne et cache le résultat.
      tempOptimizedOverlay = await prepareOptimizedOverlay(overlaySource || '');
    } else {
      // Pour les images statiques, on utilise prepareOverlayImage
      // qui vérifie la validité et la convertit en PNG RGBA.
      tempOptimizedOverlay = await prepareOverlayImage(overlaySource || '');
    }
  } catch (error: any) {
    console.warn('⚠️ Failed to optimize overlay, using original:', error.message);
    // Si l'optimisation échoue, on utilise l'image d'origine comme fallback
    tempOptimizedOverlay = overlaySource;
  }

  // Copy optimized overlay to temp directory
  const tempOptimizedOverlayPath = path.join(tempDir, `overlay-optimized-${timestamp}.png`);
  const tempOutputPath = path.join(tempDir, `out-${timestamp}.mp4`);
  
  try {
    if (tempOptimizedOverlay) {
      await fs.promises.copyFile(tempOptimizedOverlay, tempOptimizedOverlayPath);
    }
    console.log('✅ Optimized overlay copied to temp directory');
  } catch (err) {
    console.error('Error copying optimized overlay:', err);
    // En cas d'erreur de copie, retourner la vidéo originale
    return {
      processedVideoPath: videoPath,
      s3Url: null
    };
  }

  // Copy input files to temp directory
  try {
    await fs.promises.copyFile(processVideoPath, tempVideoPath);
    console.log('✅ Video file copied to temp directory');
  } catch (err) {
    console.error('Error copying video file to temp directory:', err);
    throw new Error('Failed to prepare files for processing');
  }

  console.log("🚀 Temp video path:", tempVideoPath);
  console.log("🚀 Temp optimized overlay path:", tempOptimizedOverlayPath);
  console.log("🚀 Temp output path:", tempOutputPath);
  
  // Utiliser le système d'overlay GIF animé (simplifié)
  try {
    console.log(`🎬 Running animated GIF overlay processing`);
    
    // Obtenir la durée de la vidéo pour les calculs de timing
    const duration = await ffmpegProcessor.getVideoDuration(tempVideoPath);
    
    // Détecter le type d'overlay à utiliser basé sur le fichier source original
    console.log(`🔍 Checking overlay type: original=${overlaySource}, isGifOverlay=${isGifOverlay}`);
    
    if (isGifOverlay) {
      // Utiliser la nouvelle logique GIF ultra-simplifiée
      console.log('🎬 Detected GIF overlay - using ultra-simple lateral movement (no animations)');
      
      if (duration < 8) {
        // Vidéo courte : overlay statique - pas d'animation du tout
        await ffmpegProcessor.addGifOverlayStatic(
          tempVideoPath,
          overlaySource || '', // Utiliser le GIF original, pas la version optimisée
          tempOutputPath,
          {
            scale: overlayData.size ?? 120
          }
        );
      } else {
        // Vidéo longue : mouvement latéral ultra-simple droite → gauche avec redémarrage forcé
        // Use a default ffmpeg path or get it from the processor
        const ffmpegPath = 'ffmpeg'; // Default to system ffmpeg
        await addGifOverlayWithRestart(
          ffmpegPath,
          tempVideoPath,
          overlaySource || '', // Utiliser le GIF original
          tempOutputPath,
          duration,
          overlayData.size ?? 120
        );
      }
      
      console.log('✅ Ultra-simple GIF overlay processing completed');
    } else {
      // Fallback vers les anciennes méthodes pour les PNG/JPG
      console.log('🎬 Detected static image - using slide reveal animations');
      
      await ffmpegProcessor.addSlideRevealOverlay(
        tempVideoPath,
        tempOptimizedOverlayPath,
        tempOutputPath,
        duration,
        {
          scale: overlayData.size ?? 120,
          fadeInDuration: 0.7,
          fadeOutDuration: 0.7
        }
      ).catch(async (slideError: any) => {
        // Fallback cascade pour compatibilité
        console.warn('⚠️ Slide reveal failed, falling back to smooth overlay:', slideError.message);
        
        await ffmpegProcessor.addSmoothDynamicOverlay(
          tempVideoPath,
          tempOptimizedOverlayPath,
          tempOutputPath,
          duration,
          {
            scale: overlayData.size ?? 120,
            fadeInDuration: 0.7,
            fadeOutDuration: 0.8
          }
        ).catch(async (smoothError: any) => {
          console.warn('⚠️ Smooth overlay also failed, falling back to ultra-fast overlay:', smoothError.message);
          
          await ffmpegProcessor.addUltraFastOverlay(
            tempVideoPath,
            tempOptimizedOverlayPath,
            tempOutputPath,
            duration,
            {
              scale: overlayData.size ?? 120,
              fadeInDuration: 0.4,
              fadeOutDuration: 0.6
            }
          ).catch(async (ultraFastError: any) => {
            console.warn('⚠️ All advanced overlays failed, using simple overlay:', ultraFastError.message);
            
            const xPos = overlayData.customPositioning ? overlayData.overlayX ?? 10 : 10;
            const yPos = overlayData.customPositioning ? overlayData.overlayY ?? 10 : 10;
            const scale = overlayData.size ?? 120;
            
            await ffmpegProcessor.addOverlay(tempVideoPath, tempOptimizedOverlayPath, tempOutputPath, xPos, yPos, scale);
          });
        });
      });
    }
    
    console.log('✅ Modern slide reveal overlay processing completed');
    
    // Move the processed file to the final location
    const finalOutputDir = path.join(process.cwd(), 'uploads', 'processed');
    await mkdir(finalOutputDir, { recursive: true });
    const processedFilename = `processed-${timestamp}`;
    const finalOutputPath = path.join(finalOutputDir, `${processedFilename}.mp4`);
    
    await fs.promises.rename(tempOutputPath, finalOutputPath);
    console.log('✅ Ultra-fast stylized video processing complete:', finalOutputPath);
    
    // Clean up temp files
    await fs.promises.unlink(tempVideoPath).catch(() => {});
    await fs.promises.unlink(tempOptimizedOverlayPath).catch(() => {});
    
    // Supprimer le fichier temporaire de conversion si existant
    if (tempConvertedPath && await fsExists(tempConvertedPath)) {
      await fs.promises.unlink(tempConvertedPath).catch(() => {});
    }
    
    // Upload to S3 and get the URL
    let s3Url: string | null = null;
    try {
      const s3Key = `processed/${path.basename(finalOutputPath)}`;
      s3Url = await uploadToS3(finalOutputPath, s3Key);
      console.log(`✅ Video uploaded to S3: ${s3Url}`);
    } catch (err) {
      console.warn('⚠️ S3 upload failed:', err);
    }
    
    return {
      processedVideoPath: finalOutputPath,
      s3Url,
      extractedFrames: undefined // Plus d'extraction ici car déjà fait dans l'analyse IA
    };
  } catch (error) {
    console.error('❌ FFmpeg processing error:', error);
    // Clean up temp files on error
    fs.promises.unlink(tempVideoPath).catch(() => {});
    fs.promises.unlink(tempOptimizedOverlayPath).catch(() => {});
    fs.promises.unlink(tempOutputPath).catch(() => {});
    
    // Supprimer le fichier temporaire de conversion si existant
    if (tempConvertedPath) {
      fs.promises.unlink(tempConvertedPath).catch(() => {});
    }
    
    throw error;
  }
}

/**
 * Planifie le nettoyage des fichiers temporaires après un délai
 */
export function scheduleCleanup(files: string[], delayMs: number = 3600000): void {
  if (!files || files.length === 0) return;
  
  console.log(`🧹 Scheduling cleanup of ${files.length} files after ${delayMs / 1000} seconds`);
  
  setTimeout(async () => {
    console.log(`🧹 Starting cleanup of ${files.length} files`);
    
    for (const file of files) {
      try {
        if (fs.existsSync(file)) {
          await fs.promises.unlink(file);
          console.log(`🧹 Deleted: ${file}`);
        }
      } catch (error: any) {
        console.warn(`⚠️ Failed to delete file: ${file}`, error);
      }
    }
    
    console.log('🧹 Cleanup complete');
  }, delayMs);
}