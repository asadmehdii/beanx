import { ffmpegProcessor } from '../server/ffmpeg';
import path from 'path';
import fs from 'fs';

async function testGifOverlay() {
  console.log('🧪 Testing ultra-simple GIF overlay system...');
  
  try {
    // Utiliser une vidéo test existante
    const videoPath = path.join(process.cwd(), 'uploads', 'video-1753628208513-754864750.mp4');
    
    if (!fs.existsSync(videoPath)) {
      console.error('❌ Video test file not found. Please ensure you have a test video.');
      return;
    }
    
    // Utiliser un PNG comme overlay simulé (à remplacer par un vrai GIF pour le test complet)
    const overlayPath = path.join(process.cwd(), 'uploads', 'logos', 'nikelogo.png');
    
    if (!fs.existsSync(overlayPath)) {
      console.error('❌ Overlay test file not found.');
      return;
    }
    
    // Test de l'overlay statique (vidéo courte simulée)
    console.log('\n🧪 Testing static GIF overlay (simulated short video)...');
    const staticOutputPath = path.join(process.cwd(), 'uploads', 'test-static-gif-overlay.mp4');
    
    const startTime1 = Date.now();
    await ffmpegProcessor.addGifOverlayStatic(
      videoPath,
      overlayPath,
      staticOutputPath,
      { scale: 120 }
    );
    const duration1 = (Date.now() - startTime1) / 1000;
    console.log(`✅ Static overlay test completed in ${duration1.toFixed(2)}s`);
    
    // Test de l'overlay avec mouvement (vidéo longue)
    console.log('\n🧪 Testing lateral movement GIF overlay...');
    const dynamicOutputPath = path.join(process.cwd(), 'uploads', 'test-dynamic-gif-overlay.mp4');
    
    const startTime2 = Date.now();
    const testDuration = 20; // Simuler une vidéo de 20 secondes
    await ffmpegProcessor.addGifOverlaySimple(
      videoPath,
      overlayPath,
      dynamicOutputPath,
      testDuration,
      { scale: 120 }
    );
    const duration2 = (Date.now() - startTime2) / 1000;
    console.log(`✅ Dynamic overlay test completed in ${duration2.toFixed(2)}s`);
    
    console.log('\n🎉 All GIF overlay tests completed successfully!');
    console.log(`📁 Test files created:`);
    console.log(`   Static: ${staticOutputPath}`);
    console.log(`   Dynamic: ${dynamicOutputPath}`);
    
    console.log('\n🔍 Expected behavior:');
    console.log('   ✅ No fade-in/out animations');
    console.log('   ✅ Instant GIF appearance');
    console.log('   ✅ Fixed dimensions (120x120px)');
    console.log('   ✅ Static: Top-right position');
    console.log('   ✅ Dynamic: Right (0-10s) → Left (10-20s)');
    console.log('   ✅ GIF restarts when changing sides');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

testGifOverlay(); 