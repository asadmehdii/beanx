import { addGifOverlayWithRestart } from '../server/ffmpeg-gif-restart';
import { ffmpegProcessor } from '../server/ffmpeg';
import path from 'path';
import fs from 'fs';

async function testGifRestart() {
  console.log('🧪 Testing GIF restart functionality...');
  
  try {
    // Utiliser une vidéo test existante
    const videoPath = path.join(process.cwd(), 'uploads', 'video-1753628208513-754864750.mp4');
    
    if (!fs.existsSync(videoPath)) {
      console.error('❌ Video test file not found');
      return;
    }
    
    // Utiliser un PNG comme test (à remplacer par un vrai GIF)
    const overlayPath = path.join(process.cwd(), 'uploads', 'logos', 'nikelogo.png');
    
    if (!fs.existsSync(overlayPath)) {
      console.error('❌ Overlay test file not found');
      return;
    }
    
    // Test de l'overlay avec redémarrage forcé
    console.log('\n🔄 Testing GIF restart with lateral movement...');
    const outputPath = path.join(process.cwd(), 'uploads', 'test-gif-restart.mp4');
    
    const startTime = Date.now();
    const testDuration = 20; // Simuler une vidéo de 20 secondes
    
    await addGifOverlayWithRestart(
      ffmpegProcessor.ffmpegPath,
      videoPath,
      overlayPath,
      outputPath,
      testDuration,
      120
    );
    
    const duration = (Date.now() - startTime) / 1000;
    console.log(`✅ GIF restart test completed in ${duration.toFixed(2)}s`);
    
    console.log('\n🎉 GIF restart test completed successfully!');
    console.log(`📁 Test file created: ${outputPath}`);
    
    console.log('\n🔍 Expected behavior:');
    console.log('   ✅ GIF appears top-right (0-10s)');
    console.log('   ✅ GIF moves to top-left (10-20s)');
    console.log('   🔄 GIF animation RESTARTS when moving to left');
    console.log('   ✅ No fade/bounce animations');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

testGifRestart(); 