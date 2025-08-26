import { spawn } from 'child_process';
import fs from 'fs';

/**
 * Version améliorée qui force le redémarrage du GIF à chaque changement de côté
 */
export async function addGifOverlayWithRestart(
  ffmpegPath: string,
  videoPath: string,
  overlayPath: string,
  outputPath: string,
  duration: number,
  overlaySize: number = 120
): Promise<void> {
  console.log('🎬 Adding GIF overlay with forced restart on position change...');
  
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Input video file not found: ${videoPath}`);
  }
  if (!fs.existsSync(overlayPath)) {
    throw new Error(`Overlay GIF file not found: ${overlayPath}`);
  }

  const halfDuration = duration / 2;

  // SOLUTION: Utiliser trim + setpts pour forcer le redémarrage du GIF
  const filterComplex = 
    // Première instance du GIF (côté droit) - démarre normalement
    `[1:v]scale=${overlaySize}:${overlaySize}:force_original_aspect_ratio=decrease,` +
    `setpts=PTS-STARTPTS[gif_right];` +
    
    // Deuxième instance du GIF (côté gauche) - forcée à redémarrer
    `[2:v]scale=${overlaySize}:${overlaySize}:force_original_aspect_ratio=decrease[gif_left_scaled];` +
    // CLEF: trim pour créer un nouveau flux temporel, puis reset PTS
    `[gif_left_scaled]trim=start=0:duration=${duration.toFixed(3)},setpts=PTS-STARTPTS[gif_left_fresh];` +
    
    // Overlay droite (première moitié)
    `[0:v][gif_right]overlay=W*0.97-${overlaySize}:H*0.03:` +
    `enable='between(t,0,${halfDuration.toFixed(3)})'[v1];` +
    
    // Overlay gauche (deuxième moitié) - GIF redémarré depuis frame 0
    `[v1][gif_left_fresh]overlay=W*0.03:H*0.03:` +
    `enable='between(t,${halfDuration.toFixed(3)},${duration.toFixed(3)})'`;

  console.log(`🔄 GIF restart: Right (0s → ${halfDuration.toFixed(1)}s), Left (${halfDuration.toFixed(1)}s → ${duration.toFixed(1)}s) with forced animation restart`);

  return new Promise<void>((resolve, reject) => {
    const ffmpegArgs = [
      '-i', videoPath,
      '-i', overlayPath,  // Première instance du GIF
      '-i', overlayPath,  // Deuxième instance du GIF (pour le redémarrage)
      '-filter_complex', filterComplex,
      '-map', '0:a?',
      '-c:v', 'libx264',
      '-c:a', 'copy',
      '-preset', 'ultrafast',
      '-crf', '28',
      '-threads', '0',
      '-movflags', '+faststart',
      '-y', outputPath
    ];
    
    console.log(`🔄 FFmpeg GIF restart: ${ffmpegPath} [${ffmpegArgs.length} args]`);
    
    const startTime = Date.now();
    const ffmpegProcess = spawn(ffmpegPath, ffmpegArgs);
    
    let errorOutput = '';
    
    ffmpegProcess.stderr.on('data', (data) => {
      const output = data.toString();
      errorOutput += output;
      if (output.includes('frame=') && Date.now() % 1000 < 100) {
        console.log('🔄 Processing...', output.match(/frame=\s*\d+/)?.[0] || '');
      }
    });
    
    ffmpegProcess.on('close', (code) => {
      const processingTime = (Date.now() - startTime) / 1000;
      
      if (code === 0) {
        console.log(`✅ GIF overlay with restart completed in ${processingTime.toFixed(2)}s`);
        resolve();
      } else {
        console.error(`❌ GIF overlay with restart failed with code ${code} after ${processingTime.toFixed(2)}s`);
        console.error('❌ Error output:', errorOutput.substring(-500));
        reject(new Error(`GIF overlay with restart failed with code ${code}`));
      }
    });
    
    ffmpegProcess.on('error', (error) => {
      console.error('❌ GIF overlay with restart process error:', error);
      reject(error);
    });
  });
} 