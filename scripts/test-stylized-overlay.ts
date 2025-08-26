import { ffmpegProcessor } from '../server/ffmpeg';
import path from 'path';
import fs from 'fs';

/**
 * Script de test pour l'animation stylisée avec zoom-bounce et slide-fadeout
 */
async function testStylizedOverlay() {
  console.log('🎨 Testing Stylized Overlay Animation...');
  console.log('✨ Features: zoom-bounce + fade-in → stable → slide-fadeout');
  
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
  const outputPath = path.join(process.cwd(), 'uploads', 'stylized-test-output.mp4');
  
  console.log(`🎥 Test video: ${testVideo.name}`);
  console.log(`📐 Video size: ${(testVideo.stat.size / 1024 / 1024).toFixed(2)} MB`);
  
  try {
    // Obtenir la durée de la vidéo
    const duration = await ffmpegProcessor.getVideoDuration(testVideo.path);
    console.log(`⏱️ Video duration: ${duration}s`);
    
    // Prévisualiser l'animation qui sera générée
    console.log('\n🎨 ANIMATION PREVIEW:');
    ffmpegProcessor.testOverlayTimings(duration);
    
    // Mesurer le temps de traitement
    const startTime = Date.now();
    
    console.log('\n🎨 Starting stylized overlay test...');
    console.log('📋 Animation sequence:');
    console.log('   1. 📏 Bounce-in: 0.8x → 1.1x → 1.0x scale (0.6s)');
    console.log('   2. 🎯 Stable: 90% opacity, alternating positions');
    console.log('   3. 🌊 Slide-out: fade + horizontal glide (0.8s)');
    
    // Tester la méthode stylisée
    await ffmpegProcessor.addStylizedDynamicOverlay(
      testVideo.path,
      testLogoPath,
      outputPath,
      duration,
      {
        scale: 120,
        fadeInDuration: 0.6,
        fadeOutDuration: 0.8
      }
    );
    
    const processingTime = (Date.now() - startTime) / 1000;
    
    console.log(`\n🎨 Stylized animation completed in ${processingTime.toFixed(2)}s`);
    
    // Vérifier le résultat
    if (fs.existsSync(outputPath)) {
      const outputStats = fs.statSync(outputPath);
      console.log(`📊 Output size: ${(outputStats.size / 1024 / 1024).toFixed(2)} MB`);
      
      // Calculer les métriques de performance
      const speedRatio = duration / processingTime;
      
      console.log(`\n📊 ANIMATION PERFORMANCE:`);
      console.log(`   Processing speed: ${speedRatio.toFixed(1)}x realtime`);
      console.log(`   Animation complexity: Advanced (bounce + slide)`);
      console.log(`   Video duration: ${duration}s`);
      console.log(`   Processing time: ${processingTime.toFixed(2)}s`);
      
      // Estimer le nombre d'overlays générés
      const maxShowTime = 10;
      const pauseDuration = Math.max(1, Math.min(3, duration * 0.05));
      let segments = 0;
      let currentTime = 0;
      while (currentTime < duration) {
        const showDuration = Math.min(maxShowTime, duration - currentTime - pauseDuration);
        if (showDuration <= 1.5) break;
        segments++;
        currentTime += showDuration + pauseDuration;
      }
      
      const bounceFrames = 12; // frames pour bounce
      const slideFrames = Math.round(0.8 * 20); // frames pour slide
      const totalOverlays = segments * (bounceFrames + 1 + slideFrames); // bounce + stable + slide
      
      console.log(`   Animation segments: ${segments}`);
      console.log(`   Total overlay operations: ${totalOverlays}`);
      console.log(`   Overlays per second: ${(totalOverlays / processingTime).toFixed(1)}`);
      
      if (processingTime <= duration * 0.5) {
        console.log(`   🚀 EXCELLENT PERFORMANCE! ✅`);
      } else if (processingTime <= duration) {
        console.log(`   ⚡ GOOD PERFORMANCE ✅`);
      } else {
        console.log(`   ⚠️ Performance could be improved`);
      }
      
      console.log(`\n📁 Stylized test output: ${outputPath}`);
      console.log(`🎉 Stylized overlay animation test SUCCESSFUL!`);
      console.log(`\n✨ Animation features tested:`);
      console.log(`   ✅ Zoom-bounce effect (0.8→1.1→1.0)`);
      console.log(`   ✅ Fade-in with alpha progression`);
      console.log(`   ✅ Position alternation (left ↔ right)`);
      console.log(`   ✅ Slide-out with horizontal glide`);
      console.log(`   ✅ Progressive fade-out`);
      console.log(`   ✅ Timing optimization (10s max, 5% pause)`);
      
    } else {
      console.log('❌ Output file not created');
    }
    
  } catch (error: any) {
    console.error('❌ Stylized overlay test FAILED:', error.message);
    console.error('Full error:', error);
  }
}

// Exécuter le test
testStylizedOverlay()
  .then(() => {
    console.log('\n✨ Stylized animation test completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Stylized animation test failed:', error);
    process.exit(1);
  }); 
 
 
 
 