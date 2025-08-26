import { ffmpegProcessor } from '../server/ffmpeg';
import path from 'path';
import fs from 'fs';

/**
 * Script de test de performance pour l'overlay ultra-rapide
 * Objectif: < 2 secondes pour 30s de vidéo
 */
async function testUltraFastOverlay() {
  console.log('🚀 Testing Ultra-Fast Overlay Performance...');
  
  const uploadsDir = path.join(process.cwd(), 'uploads');
  const testLogoPath = path.join(process.cwd(), 'uploads/logos', 'loreallogo.png');
  
  // Trouver une vidéo de test
  const videoFiles = fs.readdirSync(uploadsDir)
    .filter(file => file.endsWith('.mp4'))
    .map(file => ({
      name: file,
      path: path.join(uploadsDir, file),
      stat: fs.statSync(path.join(uploadsDir, file))
    }))
    .sort((a, b) => b.stat.mtime.getTime() - a.stat.mtime.getTime());
  
  if (videoFiles.length === 0) {
    console.log('❌ No video files found for testing');
    return;
  }
  
  if (!fs.existsSync(testLogoPath)) {
    console.log('❌ No test logo found at:', testLogoPath);
    return;
  }
  
  const testVideo = videoFiles[0];
  const outputPath = path.join(process.cwd(), 'uploads', 'ultra-fast-test-output.mp4');
  
  console.log(`🎥 Test video: ${testVideo.name}`);
  console.log(`📐 Video size: ${(testVideo.stat.size / 1024 / 1024).toFixed(2)} MB`);
  
  try {
    // Obtenir la durée de la vidéo
    const duration = await ffmpegProcessor.getVideoDuration(testVideo.path);
    console.log(`⏱️ Video duration: ${duration}s`);
    
    // Mesurer le temps de traitement
    const startTime = Date.now();
    
    console.log('\n🚀 Starting ultra-fast overlay test...');
    
    // Tester la méthode ultra-rapide
    await ffmpegProcessor.addUltraFastOverlay(
      testVideo.path,
      testLogoPath,
      outputPath,
      duration,
      {
        scale: 120,
        fadeInDuration: 0.3,
        fadeOutDuration: 0.5
      }
    );
    
    const processingTime = (Date.now() - startTime) / 1000;
    
    console.log(`\n⚡ Processing completed in ${processingTime.toFixed(2)}s`);
    
    // Vérifier le résultat
    if (fs.existsSync(outputPath)) {
      const outputStats = fs.statSync(outputPath);
      console.log(`📊 Output size: ${(outputStats.size / 1024 / 1024).toFixed(2)} MB`);
      
      // Calculer les métriques de performance
      const speedRatio = duration / processingTime;
      const targetTime = 2; // Objectif: 2 secondes
      
      console.log(`\n📊 PERFORMANCE METRICS:`);
      console.log(`   Processing speed: ${speedRatio.toFixed(1)}x realtime`);
      console.log(`   Target: < ${targetTime}s for 30s video`);
      console.log(`   Actual: ${processingTime.toFixed(2)}s for ${duration}s video`);
      
      if (processingTime <= targetTime) {
        console.log(`   🎯 TARGET ACHIEVED! ✅`);
      } else {
        console.log(`   ⚠️ Target missed by ${(processingTime - targetTime).toFixed(2)}s`);
      }
      
      console.log(`\n📁 Test output: ${outputPath}`);
      console.log(`🎉 Ultra-fast overlay test SUCCESSFUL!`);
      
    } else {
      console.log('❌ Output file not created');
    }
    
  } catch (error) {
    console.error('❌ Ultra-fast overlay test FAILED:', error);
  }
}

// Exécuter le test
testUltraFastOverlay()
  .then(() => {
    console.log('\n✅ Performance test completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Performance test failed:', error);
    process.exit(1);
  }); 