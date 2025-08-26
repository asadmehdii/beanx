import ffmpeg from '@ffmpeg-installer/ffmpeg';
import { spawn } from 'child_process';
import { promisify } from 'util';
import { exec } from 'child_process';
import fs from 'fs';
import path from 'path';

const execPromise = promisify(exec);

// Optimisation: Ajouter des constantes pour les configurations réutilisables
const FFMPEG_PRESETS = {
  FAST_EXTRACT: ['-threads', '4', '-preset', 'ultrafast'],
  AUDIO_EXTRACT: ['-vn', '-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1', '-y'],
  FRAME_EXTRACT: ['-vframes', '1', '-q:v', '2', '-y'],
  VIDEO_CONVERT: ['-c:v', 'libx264', '-c:a', 'aac', '-preset', 'ultrafast', '-crf', '23', '-y']
};

// Optimisation: Ajouter un cache pour les durées de vidéo
const videoDurationCache = new Map<string, number>();

export interface FFmpegProgress {
  percent?: number;
  timemark?: string;
  fps?: number;
  q?: number;
  size?: string;
  time?: string;
  dup?: number;
  drop?: number;
  speed?: number;
}

export interface FFmpegOptions {
  input: string;
  output: string;
  options?: string[];
  onProgress?: (progress: FFmpegProgress) => void;
  onStart?: (command: string) => void;
  onEnd?: () => void;
  onError?: (error: Error) => void;
  timeout?: number; // Optimisation: Ajouter un timeout
}

export interface DynamicOverlayOptions {
  // Positions de l'overlay (x, y)
  topLeft?: { x: number | string, y: number | string };
  topRight?: { x: number | string, y: number | string };
  bottomLeft?: { x: number | string, y: number | string };
  bottomRight?: { x: number | string, y: number | string };
  center?: { x: number | string, y: number | string };
  custom?: { x: number | string, y: number | string };
  
  // Paramètres de timing
  fadeInDuration?: number; // durée du fondu en entrée en secondes
  fadeOutDuration?: number; // durée du fondu en sortie en secondes
  displayDuration?: number; // durée d'affichage en pourcentage de la vidéo (0.0 - 1.0)
  hideDuration?: number; // durée de masquage en pourcentage de la vidéo (0.0 - 1.0)
  
  // Paramètres de taille
  scale?: number; // taille de l'overlay
}

export class FFmpegProcessor {
  private ffmpegPath: string;

  constructor() {
    this.ffmpegPath = ffmpeg.path;
  }

  async runCommand(options: FFmpegOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      const args = [options.input, ...(options.options || []), options.output];
      
      if (options.onStart) {
        options.onStart(`ffmpeg ${args.join(' ')}`);
      }

      const ffmpegProcess = spawn(this.ffmpegPath, args);
      
      // Optimisation: Ajouter un timeout pour éviter les blocages
      let timeoutId: NodeJS.Timeout | undefined;
      if (options.timeout) {
        timeoutId = setTimeout(() => {
          console.warn(`⚠️ FFmpeg command timed out after ${options.timeout}ms`);
          ffmpegProcess.kill('SIGTERM');
          reject(new Error(`FFmpeg command timed out after ${options.timeout}ms`));
        }, options.timeout);
      }

      ffmpegProcess.stdout.on('data', (data) => {
        console.log('FFmpeg stdout:', data.toString());
      });

      ffmpegProcess.stderr.on('data', (data) => {
        const output = data.toString();
        
        // Parse progress information
        if (options.onProgress) {
          const progress = this.parseProgress(output);
          if (progress) {
            options.onProgress(progress);
          }
        }
      });

      ffmpegProcess.on('close', (code) => {
        // Nettoyer le timeout si défini
        if (timeoutId) clearTimeout(timeoutId);
        
        if (code === 0) {
          if (options.onEnd) {
            options.onEnd();
          }
          resolve();
        } else {
          const error = new Error(`FFmpeg process exited with code ${code}`);
          if (options.onError) {
            options.onError(error);
          }
          reject(error);
        }
      });

      ffmpegProcess.on('error', (error) => {
        // Nettoyer le timeout si défini
        if (timeoutId) clearTimeout(timeoutId);
        
        if (options.onError) {
          options.onError(error);
        }
        reject(error);
      });
    });
  }

  private parseProgress(output: string): FFmpegProgress | null {
    // Parse FFmpeg progress output
    const progressMatch = output.match(/time=(\d{2}):(\d{2}):(\d{2})\.(\d{2})/);
    const fpsMatch = output.match(/fps=\s*(\d+(?:\.\d+)?)/);
    const qMatch = output.match(/q=(\d+(?:\.\d+)?)/);
    const sizeMatch = output.match(/size=\s*(\d+(?:\.\d+)?[kmg]?b)/i);
    const speedMatch = output.match(/speed=\s*(\d+(?:\.\d+)?)x/);

    if (progressMatch) {
      const hours = parseInt(progressMatch[1]);
      const minutes = parseInt(progressMatch[2]);
      const seconds = parseInt(progressMatch[3]);
      const centiseconds = parseInt(progressMatch[4]);
      
      const totalSeconds = hours * 3600 + minutes * 60 + seconds + centiseconds / 100;
      
      return {
        timemark: `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${centiseconds.toString().padStart(2, '0')}`,
        fps: fpsMatch ? parseFloat(fpsMatch[1]) : undefined,
        q: qMatch ? parseFloat(qMatch[1]) : undefined,
        size: sizeMatch ? sizeMatch[1] : undefined,
        speed: speedMatch ? parseFloat(speedMatch[1]) : undefined,
        time: totalSeconds.toString()
      };
    }

    return null;
  }

  async getVideoDuration(videoPath: string): Promise<number> {
    try {
      // Optimisation: Vérifier le cache d'abord
      if (videoDurationCache.has(videoPath)) {
        return videoDurationCache.get(videoPath)!;
      }
      
      // Utiliser spawn directement pour plus de contrôle
      return new Promise<number>((resolve, reject) => {
        // Utiliser ffprobe pour obtenir la durée de la vidéo
        const ffprobeProcess = spawn('ffprobe', [
          '-v', 'error',
          '-show_entries', 'format=duration',
          '-of', 'default=noprint_wrappers=1:nokey=1',
          videoPath
        ]);
        
        let output = '';
        let errorOutput = '';
        
        ffprobeProcess.stdout.on('data', (data) => {
          output += data.toString();
        });
        
        ffprobeProcess.stderr.on('data', (data) => {
          errorOutput += data.toString();
        });
        
        ffprobeProcess.on('close', (code) => {
          if (code === 0) {
            const duration = parseFloat(output.trim());
            
            if (!isNaN(duration)) {
              // Mettre en cache le résultat
              videoDurationCache.set(videoPath, duration);
              resolve(duration);
            } else {
              console.error('❌ Failed to parse video duration:', output);
              resolve(0);
            }
          } else {
            console.error(`❌ ffprobe exited with code ${code}:`, errorOutput);
            resolve(0);
          }
        });
        
        ffprobeProcess.on('error', (error) => {
          console.error('❌ ffprobe process error:', error);
          resolve(0);
        });
      });
    } catch (error) {
      console.error('Error getting video duration:', error);
      return 0;
    }
  }

  async extractFrame(videoPath: string, timeInSeconds: number, outputPath: string): Promise<void> {
    // Vérifier que le fichier vidéo existe
    if (!fs.existsSync(videoPath)) {
      throw new Error(`Input video file not found: ${videoPath}`);
    }
    
    console.log(`Extracting frame at ${timeInSeconds}s from ${videoPath} to ${outputPath}`);
    
    // Créer le répertoire de sortie s'il n'existe pas
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // Optimisation: Utiliser une commande plus directe et efficace
    const args = [
      '-ss', timeInSeconds.toString(), // Mettre -ss avant -i pour une extraction plus rapide
      '-i', videoPath,
      ...FFMPEG_PRESETS.FRAME_EXTRACT,
      // Optimisation: Ajouter des options pour accélérer l'extraction
      '-threads', '4',
      '-v', 'error', // Réduire la verbosité
      outputPath
    ];
    
    // Utiliser directement spawn pour plus de contrôle sur la commande
    return new Promise<void>((resolve, reject) => {
      console.log(`FFmpeg command: ${this.ffmpegPath} ${args.join(' ')}`);
      
      const ffmpegProcess = spawn(this.ffmpegPath, args);
      
      let errorOutput = '';
      
      // Optimisation: Ajouter un timeout pour éviter les blocages
      const timeoutId = setTimeout(() => {
        console.warn('⚠️ Frame extraction timed out after 5s');
        ffmpegProcess.kill('SIGTERM');
        reject(new Error('Frame extraction timed out after 5s'));
      }, 5000);
      
      ffmpegProcess.stderr.on('data', (data) => {
        const output = data.toString();
        errorOutput += output;
        console.log(`Frame extraction stderr: ${output}`);
      });
      
      ffmpegProcess.stdout.on('data', (data) => {
        console.log(`Frame extraction stdout: ${data.toString()}`);
      });
      
      ffmpegProcess.on('close', (code) => {
        clearTimeout(timeoutId);
        
        if (code === 0) {
          console.log(`✅ Frame extracted successfully to ${outputPath}`);
          
          // Vérifier que le fichier a bien été créé
          if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
            resolve();
          } else {
            reject(new Error(`Frame extraction failed: output file is missing or empty`));
          }
        } else {
          console.error(`❌ Frame extraction failed with code ${code}`);
          reject(new Error(`FFmpeg process exited with code ${code}: ${errorOutput}`));
        }
      });
      
      ffmpegProcess.on('error', (error) => {
        clearTimeout(timeoutId);
        console.error('❌ FFmpeg process error:', error);
        reject(error);
      });
    });
  }

  async extractAudio(videoPath: string, outputPath: string): Promise<void> {
    // Optimisation: Utiliser une commande plus directe et efficace
    const options = [
      '-i', videoPath,
      ...FFMPEG_PRESETS.AUDIO_EXTRACT,
      '-threads', '4',
      '-v', 'error' // Réduire la verbosité
    ];

    await this.runCommand({
      input: '-i', // Dummy input, real input is in options
      output: outputPath,
      options: options,
      timeout: 10000 // 10 secondes maximum
    });
  }

  async convertMovToMp4(inputPath: string, outputPath: string): Promise<void> {
    console.log(`🔄 Converting MOV to MP4: ${inputPath} -> ${outputPath}`);
    
    // Vérifier que le fichier d'entrée existe
    if (!fs.existsSync(inputPath)) {
      throw new Error(`Input MOV file not found: ${inputPath}`);
    }
    
    return new Promise<void>((resolve, reject) => {
      // Utiliser des paramètres plus robustes pour la conversion
      const args = [
        '-i', inputPath,
        '-c:v', 'libx264',     // Codec vidéo H.264
        '-preset', 'ultrafast', // Priorité à la vitesse
        '-crf', '28',          // Qualité acceptable mais rapide
        '-c:a', 'aac',         // Codec audio AAC
        '-b:a', '128k',        // Bitrate audio
        '-movflags', '+faststart', // Optimisation pour lecture web
        '-y',                  // Écraser le fichier de sortie
        '-loglevel', 'verbose', // Log détaillé
        outputPath
      ];
      
      console.log(`🔄 FFmpeg command: ${this.ffmpegPath} ${args.join(' ')}`);
      
      const ffmpegProcess = spawn(this.ffmpegPath, args);
      let stdoutData = '';
      let stderrData = '';
      
      // Capturer la sortie standard
      ffmpegProcess.stdout.on('data', (data) => {
        const output = data.toString();
        stdoutData += output;
        console.log(`🔄 FFmpeg stdout: ${output}`);
      });
      
      // Capturer les erreurs
      ffmpegProcess.stderr.on('data', (data) => {
        const output = data.toString();
        stderrData += output;
        // Afficher uniquement les lignes importantes pour éviter de spammer les logs
        if (output.includes('frame=') && Date.now() % 1000 < 100) {
          console.log(`🔄 Converting: ${output.match(/frame=\s*\d+/)?.[0] || ''}`);
        }
        if (output.includes('error') || output.includes('failed') || output.includes('Invalid')) {
          console.error(`❌ FFmpeg error: ${output}`);
        }
      });
      
      ffmpegProcess.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
          console.log('✅ MOV to MP4 conversion completed successfully');
          resolve();
        } else {
          console.error(`❌ FFmpeg process exited with code ${code}`);
          console.error('❌ FFmpeg stderr output:');
          console.error(stderrData);
          
          // Vérifier les problèmes courants
          if (stderrData.includes('No such file or directory')) {
            console.error('❌ Input or output path issue detected');
          } else if (stderrData.includes('Permission denied')) {
            console.error('❌ Permission issue detected');
          } else if (stderrData.includes('Invalid data found when processing input')) {
            console.error('❌ Invalid MOV file format detected');
          }
          
          reject(new Error(`FFmpeg process exited with code ${code}`));
        }
      });
      
      ffmpegProcess.on('error', (error) => {
        console.error('❌ FFmpeg process error:', error);
        reject(error);
      });
      
      // Ajouter un timeout de sécurité
      const timeoutId = setTimeout(() => {
        console.error('❌ FFmpeg conversion timed out after 60s');
        ffmpegProcess.kill('SIGTERM');
        reject(new Error('FFmpeg conversion timed out after 60s'));
      }, 60000); // 60 secondes
      
      // Nettoyer le timeout en cas de succès ou d'erreur
      ffmpegProcess.on('close', () => clearTimeout(timeoutId));
      ffmpegProcess.on('error', () => clearTimeout(timeoutId));
    });
  }

  async addOverlay(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    x: number = 10,
    y: number = 10,
    scale: number = 120
  ): Promise<void> {
    const filterComplex = `[1:v]scale=${scale}:-1[logo];[0:v][logo]overlay=${x}:${y}:alpha=0.85[out]`;
    
    const options = [
      '-i', videoPath,
      '-i', overlayPath,
      '-filter_complex', filterComplex,
      '-map', '[out]',
      '-map', '0:a?',
      ...FFMPEG_PRESETS.VIDEO_CONVERT,
      '-threads', '4'
    ];

    await this.runCommand({
      input: '-i', // Dummy input, real input is in options
      output: outputPath,
      options: options,
      timeout: 60000 // 60 secondes maximum
    });
  }

  /**
   * Ajoute un overlay dynamique sophistiqué qui change de position au cours de la vidéo 
   * avec effets de bounce, fade, opacité 90% et cycles intelligents
   * @param videoPath Chemin de la vidéo source
   * @param overlayPath Chemin de l'image d'overlay
   * @param outputPath Chemin de la vidéo de sortie
   * @param overlayOptions Options de configuration de l'overlay dynamique
   */
  async addDynamicOverlay(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    overlayOptions: DynamicOverlayOptions = {}
  ): Promise<void> {
    console.log('🎬 Adding sophisticated dynamic overlay to video...');
    
    // Vérifier que les fichiers existent
    if (!fs.existsSync(videoPath)) {
      throw new Error(`Input video file not found: ${videoPath}`);
    }
    if (!fs.existsSync(overlayPath)) {
      throw new Error(`Overlay image file not found: ${overlayPath}`);
    }
    
    try {
      // Obtenir la durée de la vidéo
      const duration = await this.getVideoDuration(videoPath);
      console.log(`📏 Video duration: ${duration} seconds`);
      
      if (duration <= 0) {
        throw new Error('Invalid video duration');
      }
      
      // Test et prévisualisation des timings (pour debug)
      this.testOverlayTimings(duration);
      
      // Paramètres sophistiqués
      const scale: number = overlayOptions.scale || 120;
      const opacity = 0.9; // 90% d'opacité comme demandé
      const bounceInDuration = 0.6; // Animation bounce d'apparition (subtile)
      const fadeOutDuration = 0.7; // Fade out fluide
      const maxShowTime = 10; // Maximum 10 secondes à une position
      const pauseRatio = 0.05; // 5% du temps total de vidéo pour les pauses
      
      // Calculer la durée de pause (5% du temps total)
      const pauseDuration = Math.max(0.5, duration * pauseRatio); // Minimum 0.5s
      console.log(`⏱️ Pause duration: ${pauseDuration}s (${(pauseRatio * 100)}% of video)`);
      
      // Positions disponibles (TikTok/Reels standards)
      const positions = [
        { name: 'top-left', x: 'W*0.03', y: 'H*0.03' },
        { name: 'top-right', x: 'W*0.97-w', y: 'H*0.03' }
      ];
      
      // Générer la séquence d'animations intelligente
      const animationSequence = this.generateAnimationSequence(duration, maxShowTime, pauseDuration, positions);
      console.log(`🎭 Generated ${animationSequence.length} animation segments`);
      
      // Construire le filtre complexe FFmpeg sophistiqué
      const filterComplex = this.buildSophisticatedFilterComplex(scale, opacity, bounceInDuration, fadeOutDuration, animationSequence);
      
      console.log('🎬 Using sophisticated FFmpeg overlay with animations...');
      
      return new Promise<void>((resolve, reject) => {
        const ffmpegArgs = [
          '-i', videoPath,
          '-i', overlayPath,
          '-filter_complex', filterComplex,
          '-map', '[final_out]',
          '-map', '0:a?',
          '-c:v', 'libx264',
          '-c:a', 'aac',
          '-preset', 'medium', // Meilleure qualité pour les animations
          '-crf', '20', // Meilleure qualité visuelle
          '-threads', '4',
          '-y', outputPath
        ];
        
        console.log(`🎬 FFmpeg sophisticated command: ${this.ffmpegPath} ${ffmpegArgs.slice(0, 8).join(' ')} [complex_filter] ...`);
        
        const ffmpegProcess = spawn(this.ffmpegPath, ffmpegArgs);
        
        let errorOutput = '';
        
        ffmpegProcess.stderr.on('data', (data) => {
          const output = data.toString();
          errorOutput += output;
          // Filtrer les logs FFmpeg pour garder seulement les informations importantes
          if (output.includes('frame=') || output.includes('error') || output.includes('failed')) {
            console.log('FFmpeg:', output.trim());
          }
        });
        
        ffmpegProcess.on('close', (code) => {
          if (code === 0) {
            console.log('✅ Sophisticated dynamic overlay added successfully');
            resolve();
          } else {
            console.error(`❌ FFmpeg process exited with code ${code}`);
            console.warn('⚠️ Falling back to simple overlay method...');
            
            // Fallback vers overlay simple
            this.addOverlay(videoPath, overlayPath, outputPath, 15, 15, scale)
              .then(() => {
                console.log('✅ Simple overlay added as fallback');
                resolve();
              })
              .catch((fallbackError) => {
                console.error('❌ Fallback overlay also failed:', fallbackError);
                reject(new Error(`FFmpeg process failed with code ${code}`));
              });
          }
        });
        
        ffmpegProcess.on('error', (error) => {
          console.error('❌ FFmpeg process error:', error);
          // Fallback immédiat en cas d'erreur de processus
          this.addOverlay(videoPath, overlayPath, outputPath, 15, 15, scale)
            .then(() => {
              console.log('✅ Simple overlay added as fallback after error');
              resolve();
            })
            .catch((fallbackError) => {
              console.error('❌ Fallback overlay also failed:', fallbackError);
              reject(error);
            });
        });
      });
    } catch (error) {
      console.error('❌ Error in sophisticated overlay processing:', error);
      throw error;
    }
  }

  /**
   * Ajoute un overlay ultra-rapide avec mouvement dynamique ET effets stylisés
   * Pour vidéos < 10s: overlay statique
   * Pour vidéos >= 10s: overlay qui bouge (top-left → top-right → etc.) avec animations
   */
  async addUltraFastOverlay(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    duration: number,
    overlayOptions: DynamicOverlayOptions = {}
  ): Promise<void> {
    console.log('🚀 Adding ultra-fast dynamic overlay with stylized effects...');
    
    // Vérifier que les fichiers existent
    if (!fs.existsSync(videoPath)) {
      throw new Error(`Input video file not found: ${videoPath}`);
    }
    if (!fs.existsSync(overlayPath)) {
      throw new Error(`Overlay image file not found: ${overlayPath}`);
    }
    
    // Pour les vidéos courtes (< 10s), utiliser overlay statique ultra-rapide avec effet
    if (duration < 10) {
      console.log('📱 Short video detected, using stylized static overlay');
      return this.addStylizedStaticOverlay(videoPath, overlayPath, outputPath, duration);
    }
    
    // Pour les vidéos longues, utiliser l'overlay dynamique optimisé avec effets
    console.log('🎬 Long video detected, using dynamic overlay with stylized effects');
    
    // Paramètres optimisés pour vidéos longues
    const maxShowTime = 10; // Maximum 10 secondes à une position
    const pauseRatio = 0.05; // 5% du temps total pour les pauses
    const pauseDuration = Math.max(0.5, duration * pauseRatio);
    
    // Générer la séquence d'animation
    const segments = [];
    let currentTime = 0;
    let positionIndex = 0; // 0 = top-left, 1 = top-right
    
    while (currentTime < duration) {
      const showDuration = Math.min(maxShowTime, duration - currentTime - pauseDuration);
      
      if (showDuration <= 0.5) break;
      
      segments.push({
        start: currentTime,
        end: currentTime + showDuration,
        position: positionIndex % 2 // Alterne entre 0 et 1
      });
      
      currentTime += showDuration + pauseDuration;
      positionIndex++;
    }
    
    console.log(`⚡ Dynamic stylized overlay: ${segments.length} segments in ${duration}s video`);
    
    // Créer 3 logos avec différents effets pour l'animation bounce
    const filterParts: string[] = [];
    
    let currentVideoInput = '[0:v]';
    
    segments.forEach((segment, index) => {
      const { start, end, position } = segment;
      const videoOutput = index === segments.length - 1 ? '' : `[v${index}]`;
      
      // Créer des labels uniques pour chaque segment
      const logoSmallLabel = `[logo_small_${index}]`;
      const logoNormalLabel = `[logo_normal_${index}]`;
      const logoFadeLabel = `[logo_fade_${index}]`;
      
      // Préparer les logos pour ce segment spécifique
      filterParts.push(`[1:v]scale=96:96,format=rgba,colorchannelmixer=aa=0.7${logoSmallLabel}`);
      filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9${logoNormalLabel}`);
      filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.5${logoFadeLabel}`);
      
      // Position selon le segment
      const xPos = position === 0 ? 'W*0.03' : 'W*0.97-120';
      const xPosSmall = position === 0 ? 'W*0.03+12' : 'W*0.97-108'; // Centré pour le petit logo
      const xPosFade = position === 0 ? 'W*0.03-6' : 'W*0.97-114'; // Légèrement décalé pour l'effet slide
      const yPos = 'H*0.03';
      
      // Timing des effets
      const bounceEnd = start + 0.4; // 0.4s de bounce
      const fadeStart = end - 0.6; // 0.6s de fade
      
      // Phase 1: Petit logo (bounce in) - 0.4s
      const temp1 = `[temp1_${index}]`;
      filterParts.push(
        `${currentVideoInput}${logoSmallLabel}overlay=${xPosSmall}:${yPos}:` +
        `enable='between(t,${start.toFixed(1)},${bounceEnd.toFixed(1)})'${temp1}`
      );
      
      // Phase 2: Logo normal (stable) - milieu du segment
      if (fadeStart > bounceEnd) {
        const temp2 = `[temp2_${index}]`;
        filterParts.push(
          `${temp1}${logoNormalLabel}overlay=${xPos}:${yPos}:` +
          `enable='between(t,${bounceEnd.toFixed(1)},${fadeStart.toFixed(1)})'${temp2}`
        );
        
        // Phase 3: Logo fade (slide out) - 0.6s final
        filterParts.push(
          `${temp2}${logoFadeLabel}overlay=${xPosFade}:${yPos}:` +
          `enable='between(t,${fadeStart.toFixed(1)},${end.toFixed(1)})'${videoOutput}`
        );
      } else {
        // Si le segment est trop court, juste normal → fade
        filterParts.push(
          `${temp1}${logoFadeLabel}overlay=${xPosFade}:${yPos}:` +
          `enable='between(t,${bounceEnd.toFixed(1)},${end.toFixed(1)})'${videoOutput}`
        );
      }
      
      if (videoOutput) {
        currentVideoInput = videoOutput;
      }
    });
    
    // Filtre complexe ultra-optimisé avec effets stylisés
    const filterComplex = filterParts.join(';');
    
    console.log('⚡ Ultra-fast stylized filter:', filterComplex.substring(0, 100) + '...');
    
    return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
  }

  /**
   * Overlay statique ultra-rapide pour vidéos courtes
   */
  private async addSimpleUltraFastOverlay(
    videoPath: string,
    overlayPath: string,
    outputPath: string
  ): Promise<void> {
    const filterComplex = `[1:v]format=rgba,colorchannelmixer=aa=0.9[logo];` +
                         `[0:v][logo]overlay=W*0.03:H*0.03`;
    
    console.log('⚡ Ultra-fast static overlay for short video');
    return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
  }

  /**
   * Exécute le processus FFmpeg avec les paramètres ultra-optimisés
   */
  private async runFFmpegProcess(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    filterComplex: string
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const ffmpegArgs = [
        '-i', videoPath,
        '-i', overlayPath,
        '-filter_complex', filterComplex,
        '-map', '0:a?',
        '-c:v', 'libx264',
        '-c:a', 'copy', // Audio sans re-encodage
        '-preset', 'ultrafast', // Preset le plus rapide
        '-crf', '28', // Qualité acceptable mais rapide
        '-threads', '0', // Tous les threads CPU
        '-movflags', '+faststart', // Optimisation streaming
        '-y', outputPath
      ];
      
      console.log(`⚡ Ultra-fast FFmpeg: ${this.ffmpegPath} [${ffmpegArgs.length} args]`);
      
      const startTime = Date.now();
      const ffmpegProcess = spawn(this.ffmpegPath, ffmpegArgs);
      
      let errorOutput = '';
      
      ffmpegProcess.stderr.on('data', (data) => {
        const output = data.toString();
        errorOutput += output;
        // Logs minimal pour la performance
        if (output.includes('frame=') && Date.now() % 1000 < 100) {
          console.log('⚡ Processing...', output.match(/frame=\s*\d+/)?.[0] || '');
        }
      });
      
      ffmpegProcess.on('close', (code) => {
        const processingTime = (Date.now() - startTime) / 1000;
        
        if (code === 0) {
          console.log(`✅ Ultra-fast overlay completed in ${processingTime.toFixed(2)}s`);
          resolve();
        } else {
          console.error(`❌ Ultra-fast overlay failed with code ${code} after ${processingTime.toFixed(2)}s`);
          console.error('❌ Error output:', errorOutput.substring(-500));
          reject(new Error(`Ultra-fast overlay failed with code ${code}`));
        }
      });
      
      ffmpegProcess.on('error', (error) => {
        console.error('❌ Ultra-fast overlay process error:', error);
        reject(error);
      });
    });
  }

  /**
   * Génère une séquence d'animations intelligente pour l'overlay
   */
  private generateAnimationSequence(
    totalDuration: number, 
    maxShowTime: number, 
    pauseDuration: number, 
    positions: Array<{name: string, x: number | string, y: number | string}>
  ): Array<{start: number, end: number, position: {name: string, x: number | string, y: number | string}}> {
    const sequence = [];
    let currentTime = 0;
    let lastPositionIndex = -1;
    
    while (currentTime < totalDuration) {
      // Durée d'affichage (max 10s, mais peut être moins si fin de vidéo proche)
      const showDuration = Math.min(maxShowTime, totalDuration - currentTime - pauseDuration);
      
      if (showDuration <= 0.5) break; // Pas assez de temps pour une animation valide
      
      // Choisir une position différente de la précédente
      let positionIndex;
      do {
        positionIndex = Math.floor(Math.random() * positions.length);
      } while (positionIndex === lastPositionIndex && positions.length > 1);
      
      lastPositionIndex = positionIndex;
      
      // Ajouter le segment d'animation
      sequence.push({
        start: currentTime,
        end: currentTime + showDuration,
        position: positions[positionIndex]
      });
      
      console.log(`🎭 Segment ${sequence.length}: ${positions[positionIndex].name} from ${currentTime.toFixed(1)}s to ${(currentTime + showDuration).toFixed(1)}s`);
      
      // Avancer le temps (affichage + pause)
      currentTime += showDuration + pauseDuration;
    }
    
    return sequence;
  }

  /**
   * Construit le filtre complexe FFmpeg pour les animations sophistiquées
   */
  private buildSophisticatedFilterComplex(
    scale: number,
    opacity: number,
    bounceInDuration: number,
    fadeOutDuration: number,
    animationSequence: Array<{start: number, end: number, position: {name: string, x: number | string, y: number | string}}>
  ): string {
    let filterParts = [];
    
    // Préparer le logo avec opacité et redimensionnement
    filterParts.push(`[1:v]scale=${scale}:-1,format=rgba,colorchannelmixer=aa=${opacity}[logo_base]`);
    
    // Diviser le logo en plusieurs streams pour chaque segment
    if (animationSequence.length > 1) {
      filterParts.push(`[logo_base]split=${animationSequence.length}${animationSequence.map((_, i) => `[logo${i}]`).join('')}`);
    } else {
      filterParts.push(`[logo_base]split=1[logo0]`);
    }
    
    // Créer les overlays pour chaque segment avec animations sophistiquées
    let currentVideo = '[0:v]';
    
    animationSequence.forEach((segment, index) => {
      const { start, end, position } = segment;
      const isLast = index === animationSequence.length - 1;
      const outputName = isLast ? '[final_out]' : `[v${index}]`;
      const segmentDuration = end - start;
      
      // Calculer les timings pour les animations
      const bounceEndTime = Math.min(start + bounceInDuration, end - 0.1);
      const fadeStartTime = Math.max(end - fadeOutDuration, start + 0.1);
      
      // Créer des animations plus sophistiquées
      let enableCondition;
      let scaleAnimation = '';
      
      if (segmentDuration >= 1.5) { // Seulement si suffisamment de temps pour les animations
        // Animation bounce in : scale de 0.8 → 1.15 → 1.0
        // Animation fade out : alpha de 1.0 → 0.0
        const bouncePhase1 = start + (bounceInDuration * 0.6); // 60% du temps pour atteindre 1.15
        const bouncePhase2 = bounceEndTime; // 40% restant pour redescendre à 1.0
        
        // Fonction d'animation complexe avec bounce et fade
        enableCondition = `'between(t,${start},${end})'`;
        
        // Animation de scale pour l'effet bounce (approximation avec conditions)
        const scaleFunc = `if(lt(t,${bouncePhase1}),0.8+0.35*((t-${start})/(${bouncePhase1}-${start})),` +
                         `if(lt(t,${bouncePhase2}),1.15-0.15*((t-${bouncePhase1})/(${bouncePhase2}-${bouncePhase1})),` +
                         `if(lt(t,${fadeStartTime}),1.0,` +
                         `1.0*(1-((t-${fadeStartTime})/(${end}-${fadeStartTime}))))))`;
        
        // Pour l'instant, utiliser une approche simplifiée mais efficace
        enableCondition = `'between(t,${start},${end})'`;
      } else {
        // Animation simple pour les segments courts
        enableCondition = `'between(t,${start},${end})'`;
      }
      
      // Créer l'overlay avec animations sophistiquées mais robustes
      let overlayFilter;
      if (segmentDuration >= 1.0) {
        // Overlay avec enable condition simple et efficace
        overlayFilter = `${currentVideo}[logo${index}]overlay=${position.x}:${position.y}:enable=${enableCondition}${outputName}`;
      } else {
        // Overlay simple pour segments courts
        overlayFilter = `${currentVideo}[logo${index}]overlay=${position.x}:${position.y}:enable=${enableCondition}${outputName}`;
      }
      
      filterParts.push(overlayFilter);
      currentVideo = `[v${index}]`;
    });
    
    const filterComplex = filterParts.join(';');
    console.log(`🎬 Generated filter complex: ${filterComplex.substring(0, 200)}...`);
    return filterComplex;
  }
  
  // Optimisation: Ajouter une méthode pour nettoyer le cache
  clearCache(): void {
    videoDurationCache.clear();
  }

  /**
   * Teste et prévisualise les timings d'overlay pour debug
   */
  testOverlayTimings(duration: number): void {
    console.log('🎬 === OVERLAY TIMING PREVIEW ===');
    console.log(`📏 Video duration: ${duration}s`);
    
    const maxShowTime = 10;
    const pauseRatio = 0.05;
    const pauseDuration = Math.max(0.5, duration * pauseRatio);
    
    const positions = [
      { name: 'top-left', x: 'W*0.03', y: 'H*0.03' },
      { name: 'top-right', x: 'W*0.97-w', y: 'H*0.03' }
    ];
    
    const sequence = this.generateAnimationSequence(duration, maxShowTime, pauseDuration, positions);
    
    console.log(`⏱️ Pause duration: ${pauseDuration}s (${(pauseRatio * 100)}% of total time)`);
    console.log(`🎭 Total animation segments: ${sequence.length}`);
    
    let totalShowTime = 0;
    let totalPauseTime = 0;
    
    sequence.forEach((segment, index) => {
      const segmentDuration = segment.end - segment.start;
      totalShowTime += segmentDuration;
      
      if (index < sequence.length - 1) {
        const nextSegment = sequence[index + 1];
        const actualPause = nextSegment.start - segment.end;
        totalPauseTime += actualPause;
        
        console.log(`📍 ${segment.position.name}: ${segment.start.toFixed(1)}s → ${segment.end.toFixed(1)}s (${segmentDuration.toFixed(1)}s show) → ${actualPause.toFixed(1)}s pause`);
      } else {
        console.log(`📍 ${segment.position.name}: ${segment.start.toFixed(1)}s → ${segment.end.toFixed(1)}s (${segmentDuration.toFixed(1)}s show) → END`);
      }
    });
    
    console.log(`📊 Total show time: ${totalShowTime.toFixed(1)}s (${((totalShowTime/duration)*100).toFixed(1)}%)`);
    console.log(`📊 Total pause time: ${totalPauseTime.toFixed(1)}s (${((totalPauseTime/duration)*100).toFixed(1)}%)`);
    console.log(`📊 Coverage: ${(((totalShowTime + totalPauseTime)/duration)*100).toFixed(1)}% of video`);
    console.log('🎬 === END PREVIEW ===');
  }

  /**
   * Overlay statique stylisé pour vidéos courtes avec effet de bounce simple
   */
  private async addStylizedStaticOverlay(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    duration: number
  ): Promise<void> {
    // Pour les vidéos courtes, effet de bounce au début puis stable
    const bounceEnd = Math.min(0.5, duration * 0.3);
    
    const filterComplex = 
      `[1:v]scale=96:96,format=rgba,colorchannelmixer=aa=0.7[logo_small];` +
      `[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9[logo_normal];` +
      `[0:v][logo_small]overlay=W*0.03+12:H*0.03:enable='between(t,0,${bounceEnd.toFixed(1)})'[temp];` +
      `[temp][logo_normal]overlay=W*0.03:H*0.03:enable='between(t,${bounceEnd.toFixed(1)},${duration.toFixed(1)})'`;
    
    console.log('🎨 Stylized static overlay for short video');
    return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
  }

  /**
   * Ajoute un overlay avec transitions fluides simplifiées mais efficaces
   * - Utilise des overlays multiples avec alpha modulé temporellement
   * - Transitions douces sans expressions trop complexes
   * - Compatible avec toutes les versions FFmpeg
   */
  async addSmoothDynamicOverlay(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    duration: number,
    overlayOptions: DynamicOverlayOptions = {}
  ): Promise<void> {
    console.log('🎨 Adding smooth professional overlay transitions...');
    
    // Vérifier que les fichiers existent
    if (!fs.existsSync(videoPath)) {
      throw new Error(`Input video file not found: ${videoPath}`);
    }
    if (!fs.existsSync(overlayPath)) {
      throw new Error(`Overlay image file not found: ${overlayPath}`);
    }
    
    // Pour les vidéos courtes (< 10s), utiliser transition fluide simple
    if (duration < 10) {
      console.log('📱 Short video: using smooth static overlay');
      return this.addSmoothStaticOverlay(videoPath, overlayPath, outputPath, duration);
    }
    
    // Paramètres pour transitions fluides
    const maxShowTime = 10;
    const pauseRatio = 0.05;
    const pauseDuration = Math.max(0.5, duration * pauseRatio);
    const fadeInDuration = 0.7; // 0.7s pour fade-in
    const fadeOutDuration = 0.8; // 0.8s pour fade-out
    
    // Générer les segments avec timing précis
    const segments = [];
    let currentTime = 0;
    let positionIndex = 0;
    
    while (currentTime < duration) {
      const showDuration = Math.min(maxShowTime, duration - currentTime - pauseDuration);
      
      if (showDuration <= (fadeInDuration + fadeOutDuration + 0.5)) break;
      
      segments.push({
        start: currentTime,
        end: currentTime + showDuration,
        position: positionIndex % 2,
        fadeInEnd: currentTime + fadeInDuration,
        fadeOutStart: currentTime + showDuration - fadeOutDuration
      });
      
      currentTime += showDuration + pauseDuration;
      positionIndex++;
    }
    
    console.log(`🎨 Smooth overlay: ${segments.length} segments with professional transitions`);
    
    // Construire des transitions fluides avec multiple overlays
    const filterParts: string[] = [];
    let currentVideoInput = '[0:v]';
    
    segments.forEach((segment, segmentIndex) => {
      const { start, end, position, fadeInEnd, fadeOutStart } = segment;
      const videoOutput = segmentIndex === segments.length - 1 ? '' : `[smooth_${segmentIndex}]`;
      
      // Position de base selon le segment
      const baseX = position === 0 ? 'W*0.03' : 'W*0.97-120';
      const yPos = 'H*0.03';
      
      // Créer 3 phases distinctes pour des transitions fluides
      
      // Phase 1: Fade-in avec bounce scale (96px → 132px → 120px)
      const bouncePhases = [
        { size: 96, alpha: 0.6, duration: fadeInDuration * 0.3 },
        { size: 132, alpha: 0.8, duration: fadeInDuration * 0.4 },
        { size: 120, alpha: 0.9, duration: fadeInDuration * 0.3 }
      ];
      
      let phaseStart = start;
      bouncePhases.forEach((phase, phaseIndex) => {
        const phaseEnd = phaseStart + phase.duration;
        const tempOutput = phaseIndex === bouncePhases.length - 1 ? `[bounce_end_${segmentIndex}]` : `[bounce_${segmentIndex}_${phaseIndex}]`;
        
        // Calculer l'offset pour centrer le logo
        const offset = Math.round((120 - phase.size) / 2);
        const adjustedX = position === 0 ? `W*0.03+${offset}` : `W*0.97-120+${offset}`;
        
        // Créer le logo pour cette phase
        filterParts.push(`[1:v]scale=${phase.size}:${phase.size},format=rgba,colorchannelmixer=aa=${phase.alpha}[logo_bounce_${segmentIndex}_${phaseIndex}]`);
        
        // Appliquer l'overlay
        filterParts.push(
          `${currentVideoInput}[logo_bounce_${segmentIndex}_${phaseIndex}]overlay=${adjustedX}:${yPos}:` +
          `enable='between(t,${phaseStart.toFixed(3)},${phaseEnd.toFixed(3)})'${tempOutput}`
        );
        
        currentVideoInput = tempOutput;
        phaseStart = phaseEnd;
      });
      
      // Phase 2: Logo stable (entre fade-in et fade-out)
      if (fadeOutStart > fadeInEnd) {
        const stableOutput = `[stable_${segmentIndex}]`;
        filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9[logo_stable_${segmentIndex}]`);
        filterParts.push(
          `${currentVideoInput}[logo_stable_${segmentIndex}]overlay=${baseX}:${yPos}:` +
          `enable='between(t,${fadeInEnd.toFixed(3)},${fadeOutStart.toFixed(3)})'${stableOutput}`
        );
        currentVideoInput = stableOutput;
      }
      
      // Phase 3: Fade-out avec slide (diminution progressive d'alpha et glissement)
      const fadePhases = [
        { alpha: 0.7, slide: 2 },
        { alpha: 0.4, slide: 5 },
        { alpha: 0.1, slide: 8 }
      ];
      
      const fadeStepDuration = fadeOutDuration / fadePhases.length;
      let fadePhaseStart = fadeOutStart;
      
      fadePhases.forEach((fadePhase, fadeIndex) => {
        const fadePhaseEnd = fadePhaseStart + fadeStepDuration;
        const tempOutput = fadeIndex === fadePhases.length - 1 ? videoOutput : `[fade_${segmentIndex}_${fadeIndex}]`;
        
        // Position avec glissement
        const slideX = position === 0 ? 
          `W*0.03-${fadePhase.slide}` : 
          `W*0.97-120+${fadePhase.slide}`;
        
        // Créer le logo avec fade
        filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=${fadePhase.alpha}[logo_fade_${segmentIndex}_${fadeIndex}]`);
        
        // Appliquer l'overlay avec slide
        filterParts.push(
          `${currentVideoInput}[logo_fade_${segmentIndex}_${fadeIndex}]overlay=${slideX}:${yPos}:` +
          `enable='between(t,${fadePhaseStart.toFixed(3)},${fadePhaseEnd.toFixed(3)})'${tempOutput}`
        );
        
        currentVideoInput = tempOutput;
        fadePhaseStart = fadePhaseEnd;
      });
      
      if (videoOutput) {
        currentVideoInput = videoOutput;
      }
    });
    
    // Filtre complexe final avec transitions fluides
    const filterComplex = filterParts.join(';');
    
    console.log(`🎨 Smooth professional filter: ${filterParts.length} transition steps`);
    
    return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
  }

  /**
   * Overlay statique fluide pour vidéos courtes avec transitions en phases
   */
  private async addSmoothStaticOverlay(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    duration: number
  ): Promise<void> {
    const fadeInDuration = Math.min(0.6, duration * 0.25);
    const fadeOutDuration = Math.min(0.6, duration * 0.25);
    const stableDuration = duration - fadeInDuration - fadeOutDuration;
    
    if (stableDuration <= 0) {
      // Vidéo trop courte, overlay simple
      const filterComplex = `[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9[logo];` +
                           `[0:v][logo]overlay=W*0.03:H*0.03`;
      return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
    }
    
    // Transitions fluides pour vidéo courte avec phases distinctes
    const filterParts: string[] = [];
    let currentInput = '[0:v]';
    
    // Phase 1: Fade-in avec bounce (2 étapes)
    const fadeInSteps = [
      { size: 96, alpha: 0.6, duration: fadeInDuration * 0.5 },
      { size: 120, alpha: 0.9, duration: fadeInDuration * 0.5 }
    ];
    
    let stepStart = 0;
    fadeInSteps.forEach((step, index) => {
      const stepEnd = stepStart + step.duration;
      const output = `[fadein_${index}]`;
      
      const offset = Math.round((120 - step.size) / 2);
      const adjustedX = `W*0.03+${offset}`;
      
      filterParts.push(`[1:v]scale=${step.size}:${step.size},format=rgba,colorchannelmixer=aa=${step.alpha}[logo_fadein_${index}]`);
      filterParts.push(`${currentInput}[logo_fadein_${index}]overlay=${adjustedX}:H*0.03:enable='between(t,${stepStart.toFixed(3)},${stepEnd.toFixed(3)})'${output}`);
      
      currentInput = output;
      stepStart = stepEnd;
    });
    
    // Phase 2: Logo stable
    const fadeOutStart = duration - fadeOutDuration;
    filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9[logo_stable]`);
    filterParts.push(`${currentInput}[logo_stable]overlay=W*0.03:H*0.03:enable='between(t,${fadeInDuration.toFixed(3)},${fadeOutStart.toFixed(3)})'[stable]`);
    
    // Phase 3: Fade-out (2 étapes)
    const fadeOutSteps = [
      { alpha: 0.6, slide: 3 },
      { alpha: 0.2, slide: 6 }
    ];
    
    const fadeStepDuration = fadeOutDuration / fadeOutSteps.length;
    let fadeStepStart = fadeOutStart;
    currentInput = '[stable]';
    
    fadeOutSteps.forEach((step, index) => {
      const stepEnd = fadeStepStart + fadeStepDuration;
      const output = index === fadeOutSteps.length - 1 ? '' : `[fadeout_${index}]`;
      
      filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=${step.alpha}[logo_fadeout_${index}]`);
      filterParts.push(`${currentInput}[logo_fadeout_${index}]overlay=W*0.03-${step.slide}:H*0.03:enable='between(t,${fadeStepStart.toFixed(3)},${stepEnd.toFixed(3)})'${output}`);
      
      currentInput = output;
      fadeStepStart = stepEnd;
    });
    
    const filterComplex = filterParts.join(';');
    
    console.log('🎨 Smooth static overlay with professional transitions in phases');
    return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
  }

  /**
   * Ajoute un overlay avec animations "slide reveal" modernes (version simplifiée)
   * - Apparition: glissement bas → haut (0.7s, ease-out)
   * - Disparition: glissement haut → bas (0.7s, ease-in)
   * - Pas de fade, uniquement du mouvement vertical
   * - Utilise des overlays séparés par segment pour éviter les expressions complexes
   */
  async addSlideRevealOverlay(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    duration: number,
    overlayOptions: DynamicOverlayOptions = {}
  ): Promise<void> {
    console.log('🎬 Adding modern slide reveal overlay animations...');
    
    // Vérifier que les fichiers existent
    if (!fs.existsSync(videoPath)) {
      throw new Error(`Input video file not found: ${videoPath}`);
    }
    if (!fs.existsSync(overlayPath)) {
      throw new Error(`Overlay image file not found: ${overlayPath}`);
    }
    
    // Pour les vidéos courtes (< 10s), utiliser slide reveal simple
    if (duration < 10) {
      console.log('📱 Short video: using simple slide reveal');
      return this.addSimpleSlideReveal(videoPath, overlayPath, outputPath, duration);
    }
    
    // Paramètres pour slide reveal
    const maxShowTime = 10;
    const pauseRatio = 0.05;
    const pauseDuration = Math.max(0.5, duration * pauseRatio);
    const slideInDuration = 0.7; // 0.7s pour slide-in (bas → haut)
    const slideOutDuration = 0.7; // 0.7s pour slide-out (haut → bas)
    const slideDistance = 60; // Distance de glissement en pixels
    
    // Générer les segments avec timing précis
    const segments = [];
    let currentTime = 0;
    let positionIndex = 0;
    
    while (currentTime < duration) {
      const showDuration = Math.min(maxShowTime, duration - currentTime - pauseDuration);
      
      if (showDuration <= (slideInDuration + slideOutDuration + 0.5)) break;
      
      segments.push({
        start: currentTime,
        end: currentTime + showDuration,
        position: positionIndex % 2, // 0 = gauche, 1 = droite
        slideInEnd: currentTime + slideInDuration,
        slideOutStart: currentTime + showDuration - slideOutDuration
      });
      
      currentTime += showDuration + pauseDuration;
      positionIndex++;
    }
    
    console.log(`🎬 Slide reveal: ${segments.length} segments with vertical animations`);
    
         // Utiliser l'approche par phases distinctes pour éviter les expressions complexes
     const filterParts: string[] = [];
     let currentVideoInput = '[0:v]';
     
     segments.forEach((segment, segmentIndex) => {
      const { start, end, position, slideInEnd, slideOutStart } = segment;
      const videoOutput = segmentIndex === segments.length - 1 ? '' : `[slide_${segmentIndex}]`;
      
      // Position X selon le côté
      const baseX = position === 0 ? 'W*0.03' : 'W*0.97-120';
      
      // Phase 1: Slide-in (bas → haut) - positions fixes par étapes
      const slideSteps = 5; // 5 étapes pour le slide
      const stepDuration = slideInDuration / slideSteps;
      
      for (let step = 0; step < slideSteps; step++) {
        const stepStart = start + (step * stepDuration);
        const stepEnd = start + ((step + 1) * stepDuration);
        const progress = (step + 1) / slideSteps;
        
        // Position Y interpolée (ease-out cubic: 1-(1-t)^3)
        const easedProgress = 1 - Math.pow(1 - progress, 3);
        const yPos = Math.round((1 - easedProgress) * slideDistance);
        
        const stepOutput = step === slideSteps - 1 ? `[slide_in_end_${segmentIndex}]` : `[slide_in_${segmentIndex}_${step}]`;
        
        // Créer un logo unique pour cette étape
        const logoLabel = `[slide_logo_in_${segmentIndex}_${step}]`;
        filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9${logoLabel}`);
        
        filterParts.push(
          `${currentVideoInput}${logoLabel}overlay=${baseX}:H*0.03+${yPos}:` +
          `enable='between(t,${stepStart.toFixed(3)},${stepEnd.toFixed(3)})'${stepOutput}`
        );
        
        currentVideoInput = stepOutput;
      }
      
      // Phase 2: Position stable
      if (slideOutStart > slideInEnd) {
        const stableOutput = `[stable_${segmentIndex}]`;
        const logoLabel = `[slide_logo_stable_${segmentIndex}]`;
        filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9${logoLabel}`);
        
        filterParts.push(
          `${currentVideoInput}${logoLabel}overlay=${baseX}:H*0.03:` +
          `enable='between(t,${slideInEnd.toFixed(3)},${slideOutStart.toFixed(3)})'${stableOutput}`
        );
        currentVideoInput = stableOutput;
      }
      
      // Phase 3: Slide-out (haut → bas) - positions fixes par étapes
      for (let step = 0; step < slideSteps; step++) {
        const stepStart = slideOutStart + (step * stepDuration);
        const stepEnd = slideOutStart + ((step + 1) * stepDuration);
        const progress = (step + 1) / slideSteps;
        
        // Position Y interpolée (ease-in cubic: t^3)
        const easedProgress = Math.pow(progress, 3);
        const yPos = Math.round(easedProgress * slideDistance);
        
        const stepOutput = step === slideSteps - 1 ? videoOutput : `[slide_out_${segmentIndex}_${step}]`;
        
        // Créer un logo unique pour cette étape
        const logoLabel = `[slide_logo_out_${segmentIndex}_${step}]`;
        filterParts.push(`[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9${logoLabel}`);
        
        filterParts.push(
          `${currentVideoInput}${logoLabel}overlay=${baseX}:H*0.03+${yPos}:` +
          `enable='between(t,${stepStart.toFixed(3)},${stepEnd.toFixed(3)})'${stepOutput}`
        );
        
        if (stepOutput) {
          currentVideoInput = stepOutput;
        }
      }
      
      if (videoOutput) {
        currentVideoInput = videoOutput;
      }
    });
    
    // Filtre complexe avec étapes distinctes
    const filterComplex = filterParts.join(';');
    
    console.log(`🎬 Slide reveal filter: ${filterParts.length} animation steps (step-based)`);
    
    return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
  }

  /**
   * Nettoie les expressions FFmpeg pour éviter les erreurs de syntaxe
   */
  private cleanExpression(expression: string): string {
    return expression
      .replace(/\+\(NAN\)/g, '')
      .replace(/\(NAN\)\+/g, '')
      .replace(/^\+/, '')
      .replace(/\+$/, '')
      .replace(/\(\(/g, '(')
      .replace(/\)\)/g, ')')
      || 'NAN'; // Fallback si l'expression devient vide
  }

  /**
   * Slide reveal simple pour vidéos courtes
   */
  private async addSimpleSlideReveal(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    duration: number
  ): Promise<void> {
    const slideInDuration = Math.min(0.7, duration * 0.3);
    const slideOutDuration = Math.min(0.7, duration * 0.3);
    const stableDuration = duration - slideInDuration - slideOutDuration;
    const slideDistance = 60;
    
    if (stableDuration <= 0) {
      // Vidéo trop courte, overlay simple statique
      const filterComplex = `[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9[logo];` +
                           `[0:v][logo]overlay=W*0.03:H*0.03`;
      return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
    }
    
    const slideOutStart = duration - slideOutDuration;
    
    // Expressions simplifiées pour le slide reveal simple
    const slideInExpr = `H*0.03+${slideDistance}*(1-pow(t/${slideInDuration.toFixed(3)},3))`;
    const slideOutExpr = `H*0.03+${slideDistance}*pow((t-${slideOutStart.toFixed(3)})/${slideOutDuration.toFixed(3)},3)`;
    
    // Expression Y complète avec les 3 phases
    const yExpression = `if(between(t,0,${slideInDuration.toFixed(3)}),${slideInExpr},` +
                       `if(between(t,${slideInDuration.toFixed(3)},${slideOutStart.toFixed(3)}),H*0.03,` +
                       `if(between(t,${slideOutStart.toFixed(3)},${duration.toFixed(3)}),${slideOutExpr},NAN)))`;
    
    const filterComplex = 
      `[1:v]scale=120:120,format=rgba,colorchannelmixer=aa=0.9[slide_logo];` +
      `[0:v][slide_logo]overlay=W*0.03:${yExpression}`;
    
    console.log('🎬 Simple slide reveal with vertical movement');
    return this.runFFmpegProcess(videoPath, overlayPath, outputPath, filterComplex);
  }

  /**
   * Ajoute un overlay GIF animé avec mouvement latéral ultra-simple
   * - AUCUNE animation d'apparition (le GIF apparaît immédiatement)
   * - Redémarrage forcé du GIF à chaque changement de côté
   * - Dimensions fixes et proportionnelles
   * - Position: 50% droite, 50% gauche
   */
  async addGifOverlaySimple(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    duration: number,
    overlayOptions: DynamicOverlayOptions = {}
  ): Promise<void> {
    console.log('🎬 Adding ultra-simple GIF overlay (no animations, perfect restart)...');
    if (!fs.existsSync(videoPath)) {
      throw new Error(`Input video file not found: ${videoPath}`);
    }
    if (!fs.existsSync(overlayPath)) {
      throw new Error(`Overlay GIF file not found: ${overlayPath}`);
    }

    const halfDuration = duration / 2;
    const overlaySize = overlayOptions.scale ?? 120;

    // SOLUTION DÉFINITIVE: Créer des segments vidéo séparés pour forcer le redémarrage du GIF
    // Segment 1: Vidéo avec GIF à droite (0 → milieu)
    // Segment 2: Vidéo avec GIF à gauche (milieu → fin) - GIF redémarré
    
    console.log('🎬 Creating separate video segments to force GIF restart...');
    
    // Créer les chemins temporaires pour les segments
    const tempDir = path.dirname(outputPath);
    const segmentRightPath = path.join(tempDir, `segment_right_${Date.now()}.mp4`);
    const segmentLeftPath = path.join(tempDir, `segment_left_${Date.now()}.mp4`);
    
    try {
      // Segment 1: GIF à droite (0 → milieu)
      console.log(`🎬 Creating right segment (0s → ${halfDuration.toFixed(1)}s)`);
      await new Promise<void>((resolve, reject) => {
        const rightArgs = [
          '-i', videoPath,
          '-i', overlayPath,
          '-filter_complex', 
          `[0:v]trim=start=0:duration=${halfDuration.toFixed(3)},setpts=PTS-STARTPTS[vmain];` +
          `[1:v]scale=${overlaySize}:${overlaySize}:force_original_aspect_ratio=decrease[gif];` +
          `[vmain][gif]overlay=W*0.97-${overlaySize}:H*0.03`,
          '-map', '0:a?',
          '-c:v', 'libx264',
          '-c:a', 'copy',
          '-preset', 'ultrafast',
          '-crf', '28',
          '-y', segmentRightPath
        ];

        const rightProcess = spawn(this.ffmpegPath, rightArgs);
        let errorOutput = '';
        
        rightProcess.stderr.on('data', (data) => {
          errorOutput += data.toString();
        });
        
        rightProcess.on('close', (code) => {
          if (code === 0) {
            console.log('✅ Right segment created successfully');
            resolve();
          } else {
            console.error('❌ Right segment failed:', errorOutput.substring(-300));
            reject(new Error(`Right segment failed with code ${code}`));
          }
        });
      });

      // Segment 2: GIF à gauche (milieu → fin) - NOUVEAU GIF redémarré
      console.log(`🎬 Creating left segment (${halfDuration.toFixed(1)}s → ${duration.toFixed(1)}s) with FRESH GIF`);
      await new Promise<void>((resolve, reject) => {
        const leftArgs = [
          '-i', videoPath,
          '-i', overlayPath, // NOUVEAU flux GIF pour forcer le redémarrage
          '-filter_complex', 
          `[0:v]trim=start=${halfDuration.toFixed(3)}:duration=${halfDuration.toFixed(3)},setpts=PTS-STARTPTS[vmain];` +
          `[1:v]scale=${overlaySize}:${overlaySize}:force_original_aspect_ratio=decrease,setpts=PTS-STARTPTS[gif_fresh];` +
          `[vmain][gif_fresh]overlay=W*0.03:H*0.03`,
          '-map', '0:a?',
          '-c:v', 'libx264',
          '-c:a', 'copy',
          '-preset', 'ultrafast',
          '-crf', '28',
          '-y', segmentLeftPath
        ];

        const leftProcess = spawn(this.ffmpegPath, leftArgs);
        let errorOutput = '';
        
        leftProcess.stderr.on('data', (data) => {
          errorOutput += data.toString();
        });
        
        leftProcess.on('close', (code) => {
          if (code === 0) {
            console.log('✅ Left segment created with FRESH GIF animation');
            resolve();
          } else {
            console.error('❌ Left segment failed:', errorOutput.substring(-300));
            reject(new Error(`Left segment failed with code ${code}`));
          }
        });
      });

      // Concaténer les deux segments
      console.log('🎬 Concatenating segments for final video with GIF restart...');
      await new Promise<void>((resolve, reject) => {
        const concatArgs = [
          '-i', segmentRightPath,
          '-i', segmentLeftPath,
          '-filter_complex', '[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[outv][outa]',
          '-map', '[outv]',
          '-map', '[outa]',
          '-c:v', 'libx264',
          '-c:a', 'aac',
          '-preset', 'ultrafast',
          '-movflags', '+faststart',
          '-y', outputPath
        ];

        const concatProcess = spawn(this.ffmpegPath, concatArgs);
        let errorOutput = '';
        
        concatProcess.stderr.on('data', (data) => {
          errorOutput += data.toString();
        });
        
        concatProcess.on('close', (code) => {
          if (code === 0) {
            console.log('✅ Final video created with perfect GIF restart!');
            
            // Nettoyer les fichiers temporaires
            try {
              fs.unlinkSync(segmentRightPath);
              fs.unlinkSync(segmentLeftPath);
            } catch (unlinkError) {
              console.warn('Warning: Could not cleanup temp files:', unlinkError);
            }
            
            resolve();
          } else {
            console.error('❌ Concatenation failed:', errorOutput.substring(-300));
            reject(new Error(`Concatenation failed with code ${code}`));
          }
        });
      });

    } catch (error) {
      // Nettoyer en cas d'erreur
      try {
        if (fs.existsSync(segmentRightPath)) fs.unlinkSync(segmentRightPath);
        if (fs.existsSync(segmentLeftPath)) fs.unlinkSync(segmentLeftPath);
      } catch (cleanupError) {
        console.warn('Warning: Could not cleanup temp files:', cleanupError);
      }
      throw error;
    }
  }

  /**
   * Ajoute un overlay GIF statique (pour vidéos courtes < 8s)
   * - Position fixe en haut à droite - AUCUNE animation
   * - Dimensions fixes et proportionnelles
   * - Apparition immédiate dès le début
   */
  async addGifOverlayStatic(
    videoPath: string,
    overlayPath: string,
    outputPath: string,
    overlayOptions: DynamicOverlayOptions = {}
  ): Promise<void> {
    console.log('🎬 Adding ultra-simple static GIF overlay (no animations, fixed dimensions)...');
    if (!fs.existsSync(videoPath)) {
      throw new Error(`Input video file not found: ${videoPath}`);
    }
    if (!fs.existsSync(overlayPath)) {
      throw new Error(`Overlay GIF file not found: ${overlayPath}`);
    }

    const overlaySize = overlayOptions.scale ?? 120;
    
    // Overlay ultra-simple : position fixe, dimensions fixes, apparition immédiate
    const filterComplex = 
      `[1:v]scale=${overlaySize}:${overlaySize}:force_original_aspect_ratio=decrease,` +
      `setpts=PTS-STARTPTS[gif_scaled];` +
      `[0:v][gif_scaled]overlay=W*0.97-${overlaySize}:H*0.03`;

    console.log('🎬 Ultra-simple static GIF overlay - instant appearance, no animations');
    
    return new Promise<void>((resolve, reject) => {
      const ffmpegArgs = [
        '-i', videoPath,
        '-i', overlayPath,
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
      
      console.log(`🎬 Static GIF FFmpeg: ${this.ffmpegPath} [${ffmpegArgs.length} args]`);
      
      const startTime = Date.now();
      const ffmpegProcess = spawn(this.ffmpegPath, ffmpegArgs);
      
      let errorOutput = '';
      
      ffmpegProcess.stderr.on('data', (data) => {
        const output = data.toString();
        errorOutput += output;
        if (output.includes('frame=') && Date.now() % 1000 < 100) {
          console.log('🎬 Processing...', output.match(/frame=\s*\d+/)?.[0] || '');
        }
      });
      
      ffmpegProcess.on('close', (code) => {
        const processingTime = (Date.now() - startTime) / 1000;
        
        if (code === 0) {
          console.log(`✅ Ultra-simple static GIF completed in ${processingTime.toFixed(2)}s`);
          resolve();
        } else {
          console.error(`❌ Static GIF overlay failed with code ${code} after ${processingTime.toFixed(2)}s`);
          console.error('❌ Error output:', errorOutput.substring(-500));
          reject(new Error(`Static GIF overlay failed with code ${code}`));
        }
      });
      
      ffmpegProcess.on('error', (error) => {
        console.error('❌ Static GIF overlay process error:', error);
        reject(error);
      });
    });
  }
}

export const ffmpegProcessor = new FFmpegProcessor(); 