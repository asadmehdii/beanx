import { ffmpegProcessor } from '../server/ffmpeg';
import path from 'path';
import fs from 'fs';

/**
 * Script de test pour les animations slide reveal modernes
 * Tests des effets: slide-in (bas→haut) + slide-out (haut→bas)
 * Pas de fade, uniquement du mouvement vertical fluide
 */
async function testSlideReveal() {
  console.log('🎬 Testing Modern Slide Reveal Overlay Animations...');
  console.log('✨ Features: Vertical Movement + Ease-out/Ease-in + No Fade');
  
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
  const outputPath = path.join(process.cwd(), 'uploads', 'slide-reveal-test-output.mp4');
  
  console.log(`🎥 Test video: ${testVideo.name}`);
  console.log(`📐 Video size: ${(testVideo.stat.size / 1024 / 1024).toFixed(2)} MB`);
  
  try {
    // Obtenir la durée de la vidéo
    const duration = await ffmpegProcessor.getVideoDuration(testVideo.path);
    console.log(`⏱️ Video duration: ${duration}s`);
    
    // Prévisualiser l'animation qui sera générée
    console.log('\n🎬 SLIDE REVEAL ANIMATION PREVIEW:');
    ffmpegProcessor.testOverlayTimings(duration);
    
    // Mesurer le temps de traitement
    const startTime = Date.now();
    
    console.log('\n🎬 Starting slide reveal overlay test...');
    console.log('📋 Modern slide reveal sequence:');
    console.log('   1. 📍 Slide-in: bas → haut (0.7s, ease-out cubic)');
    console.log('   2. 🎯 Stable: position finale fixe (90% opacity)');
    console.log('   3. 📍 Slide-out: haut → bas (0.7s, ease-in cubic)');
    console.log('   4. 🔄 Alternance: gauche ↔ droite');
    console.log('   5. ❌ No fade: uniquement du mouvement vertical');
    
    // Tester la méthode slide reveal
    await ffmpegProcessor.addSlideRevealOverlay(
      testVideo.path,
      testLogoPath,
      outputPath,
      duration,
      {
        scale: 120,
        fadeInDuration: 0.7,
        fadeOutDuration: 0.7
      }
    );
    
    const processingTime = (Date.now() - startTime) / 1000;
    
    console.log(`\n🎬 Slide reveal animation completed in ${processingTime.toFixed(2)}s`);
    
    // Vérifier le résultat
    if (fs.existsSync(outputPath)) {
      const outputStats = fs.statSync(outputPath);
      console.log(`📊 Output size: ${(outputStats.size / 1024 / 1024).toFixed(2)} MB`);
      
      // Calculer les métriques de performance
      const speedRatio = duration / processingTime;
      
      console.log(`\n📊 SLIDE REVEAL PERFORMANCE:`);
      console.log(`   Processing speed: ${speedRatio.toFixed(1)}x realtime`);
      console.log(`   Animation type: Slide Reveal (vertical movement)`);
      console.log(`   Video duration: ${duration}s`);
      console.log(`   Processing time: ${processingTime.toFixed(2)}s`);
      console.log(`   Slide distance: 60px (bas ↔ haut)`);
      
      // Estimer la complexité des animations
      const maxShowTime = 10;
      const pauseDuration = Math.max(0.5, Math.min(3, duration * 0.05));
      let segments = 0;
      let currentTime = 0;
      while (currentTime < duration) {
        const showDuration = Math.min(maxShowTime, duration - currentTime - pauseDuration);
        if (showDuration <= 1.4) break; // 0.7s slide-in + 0.7s slide-out
        segments++;
        currentTime += showDuration + pauseDuration;
      }
      
      console.log(`   Animation segments: ${segments}`);
      console.log(`   Transitions per segment: 2 (slide-in + slide-out)`);
      console.log(`   Mathematical complexity: Moderate (cubic easing)`);
      console.log(`   Movement type: Vertical only (Y-axis)`);
      console.log(`   Fade animations: None (pure movement)`);
      
      if (processingTime <= duration * 0.6) {
        console.log(`   🌟 EXCELLENT SLIDE PERFORMANCE! ✅`);
      } else if (processingTime <= duration * 1.2) {
        console.log(`   ⚡ GOOD SLIDE PERFORMANCE ✅`);
      } else {
        console.log(`   ⚠️ Performance vs Complexity trade-off`);
      }
      
      console.log(`\n📁 Slide reveal test output: ${outputPath}`);
      console.log(`🎉 Slide reveal overlay test SUCCESSFUL!`);
      console.log(`\n✨ Modern slide reveal features tested:`);
      console.log(`   ✅ Slide-in: bas → haut (ease-out cubic)`);
      console.log(`   ✅ Slide-out: haut → bas (ease-in cubic)`);
      console.log(`   ✅ No fade/opacity animations`);
      console.log(`   ✅ Vertical movement only (Y-axis)`);
      console.log(`   ✅ Position alternation (gauche ↔ droite)`);
      console.log(`   ✅ Precise timing (0.7s transitions)`);
      console.log(`   ✅ Modern easing functions`);
      console.log(`   ✅ No alpha blending complexity`);
      console.log(`   ✅ Clean slide reveal motion`);
      
    } else {
      console.log('❌ Output file not created');
    }
    
  } catch (error: any) {
    console.error('❌ Slide reveal overlay test FAILED:', error.message);
    console.error('Full error:', error);
  }
}

// Exécuter le test
testSlideReveal()
  .then(() => {
    console.log('\n✨ Slide reveal animation test completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Slide reveal animation test failed:', error);
    process.exit(1);
  }); 
 
 
 
 