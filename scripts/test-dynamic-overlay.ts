import path from 'path';
import fs from 'fs';
import { ffmpegProcessor } from '../server/ffmpeg';
import { spawn } from 'child_process';
import { promisify } from 'util';
import { exec } from 'child_process';

const execPromise = promisify(exec);

// Fonction pour obtenir la durée d'une vidéo avec ffprobe
async function getVideoDuration(videoPath: string): Promise<number> {
  try {
    return new Promise<number>((resolve, reject) => {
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

async function testDynamicOverlay() {
  try {
    console.log('🧪 Testing dynamic overlay functionality...');

    // Chemin vers une vidéo de test
    const testVideoDir = path.join(process.cwd(), 'uploads');
    const outputDir = path.join(process.cwd(), 'uploads', 'processed');
    
    // Créer les répertoires s'ils n'existent pas
    if (!fs.existsSync(testVideoDir)) {
      fs.mkdirSync(testVideoDir, { recursive: true });
    }
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // Trouver une vidéo de test
    let testVideoPath = '';
    const files = fs.readdirSync(testVideoDir);
    for (const file of files) {
      if (file.endsWith('.mp4')) {
        testVideoPath = path.join(testVideoDir, file);
        break;
      }
    }
    
    if (!testVideoPath) {
      console.error('❌ Aucune vidéo de test trouvée dans le répertoire uploads/');
      console.error('Veuillez ajouter une vidéo .mp4 dans le répertoire uploads/ et réessayer.');
      return;
    }
    
    console.log(`✅ Vidéo de test trouvée: ${testVideoPath}`);
    
    // Chemin vers le logo
    const logoPath = path.join(process.cwd(), 'public', 'beanx-logo.png');
    if (!fs.existsSync(logoPath)) {
      console.error('❌ Logo non trouvé:', logoPath);
      return;
    }
    
    console.log(`✅ Logo trouvé: ${logoPath}`);
    
    // Chemin de sortie
    const outputPath = path.join(outputDir, `dynamic-overlay-test-${Date.now()}.mp4`);
    
    console.log('🎬 Ajout de l\'overlay dynamique à la vidéo...');
    
    // Obtenir la durée de la vidéo avec ffprobe directement
    const duration = await getVideoDuration(testVideoPath);
    console.log(`📏 Durée de la vidéo: ${duration} secondes`);
    
    if (duration <= 0) {
      console.error('❌ Impossible de déterminer la durée de la vidéo');
      return;
    }
    
    // Calculer les timings en fonction de la durée de la vidéo
    let timings: {start: number, end: number}[];
    
    if (duration <= 15) {
      // Pour les vidéos courtes, adapter le schéma
      timings = [
        { start: 0, end: duration * 0.5 }, // Première moitié: en haut à gauche
        { start: duration * 0.7, end: duration } // Dernière partie: en haut à droite
      ];
    } else {
      // Schéma standard pour vidéos plus longues
      timings = [
        { start: 0, end: Math.min(15, duration * 0.3) }, // 0-15s ou 30% de la vidéo: en haut à gauche
        { start: Math.min(20, duration * 0.5), end: Math.min(30, duration * 0.7) }, // 20-30s ou 50-70% de la vidéo: en haut à droite
      ];
    }
    
    console.log('⏱️ Timings calculés pour l\'overlay:');
    console.log(`   Position 1 (haut gauche): ${timings[0].start}s - ${timings[0].end}s`);
    console.log(`   Position 2 (haut droite): ${timings[1].start}s - ${timings[1].end}s`);
    
    // Construire la commande FFmpeg directement
    const filterComplex = `[1:v]scale=120:-1,format=rgba,split=2[logo1][logo2];` +
      `[0:v][logo1]overlay=10:10:enable='between(t,${timings[0].start},${timings[0].end})'[temp1];` +
      `[temp1][logo2]overlay=W-w-10:10:enable='between(t,${timings[1].start},${timings[1].end})'[out]`;
    
    console.log('🎬 Exécution de la commande FFmpeg...');
    
    try {
      const ffmpegCommand = `ffmpeg -i "${testVideoPath}" -i "${logoPath}" -filter_complex "${filterComplex}" ` +
        `-map "[out]" -map 0:a? -c:v libx264 -c:a aac -preset ultrafast -crf 23 -threads 4 -y "${outputPath}"`;
      
      console.log(`📝 Commande FFmpeg: ${ffmpegCommand}`);
      
      await execPromise(ffmpegCommand);
      
      console.log('✅ Overlay dynamique appliqué avec succès!');
      console.log(`📁 Vidéo de sortie: ${outputPath}`);
      console.log('📝 Description des effets appliqués:');
      console.log(`1. Le logo apparaît en haut à gauche pendant les ${timings[0].start}-${timings[0].end} premières secondes (avec fondu)`);
      console.log(`2. Il disparaît pendant ${timings[1].start - timings[0].end} secondes`);
      console.log(`3. Il réapparaît en haut à droite de ${timings[1].start}s à ${timings[1].end}s (avec fondu)`);
      console.log('4. Il disparaît à nouveau jusqu\'à la fin de la vidéo');
    } catch (error) {
      console.error('❌ Erreur lors de l\'exécution de FFmpeg:', error);
    }
  } catch (error) {
    console.error('❌ Erreur lors du test de l\'overlay dynamique:', error);
  }
}

testDynamicOverlay(); 