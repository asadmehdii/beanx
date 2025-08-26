import { ffmpegProcessor } from '../server/ffmpeg';
import path from 'path';
import fs from 'fs';

async function testGifRestartV2() {
  console.log('🧪 Testing GIF restart V2 (temporal offset approach)...');
  
  try {
    // Utiliser une vidéo test existante
    const videoPath = path.join(process.cwd(), 'uploads', 'video-1753628208513-754864750.mp4');
    
    if (!fs.existsSync(videoPath)) {
      console.error('❌ Video test file not found');
      return;
    }
    
    // Chercher un GIF réel dans les overlays
    const overlaysDir = path.join(process.cwd(), 'uploads', 'overlays');
    let gifPath = '';
    
    if (fs.existsSync(overlaysDir)) {
      const gifFiles = fs.readdirSync(overlaysDir).filter(file => 
        file.toLowerCase().endsWith('.gif')
      );
      
      if (gifFiles.length > 0) {
        gifPath = path.join(overlaysDir, gifFiles[0]);
        console.log(`🎯 Found GIF: ${gifFiles[0]}`);
      }
    }
    
    // Fallback vers un PNG si pas de GIF trouvé
    if (!gifPath) {
      gifPath = path.join(process.cwd(), 'uploads', 'logos', 'nikelogo.png');
      console.log('📝 Using PNG as test overlay (simulating GIF logic)');
    }
    
    if (!fs.existsSync(gifPath)) {
      console.error('❌ Overlay test file not found');
      return;
    }
    
    // Test de l'overlay avec redémarrage forcé V2
    console.log('\n🔄 Testing GIF restart V2 with temporal offset...');
    const outputPath = path.join(process.cwd(), 'uploads', 'test-gif-restart-v2.mp4');
    
    const startTime = Date.now();
    const testDuration = 20; // Simuler une vidéo de 20 secondes
    
    await ffmpegProcessor.addGifOverlaySimple(
      videoPath,
      gifPath,
      outputPath,
      testDuration,
      { scale: 120 }
    );
    
    const duration = (Date.now() - startTime) / 1000;
    console.log(`✅ GIF restart V2 test completed in ${duration.toFixed(2)}s`);
    
    console.log('\n🎉 GIF restart V2 test completed successfully!');
    console.log(`📁 Test file created: ${outputPath}`);
    
    console.log('\n🔍 Expected behavior:');
    console.log('   ✅ GIF appears top-right (0-10s)');
    console.log('   ✅ GIF moves to top-left (10-20s)');
    console.log('   🔄 GIF animation RESTARTS from frame 0 when moving to left');
    console.log('   ✅ Temporal offset forces fresh animation timeline');
    console.log('   ✅ No fade/bounce animations');
    
    console.log('\n🔬 Technical details:');
    console.log('   📊 Method: setpts=PTS-STARTPTS-offset/TB');
    console.log('   ⏰ Offset: Half video duration');
    console.log('   🎯 Result: Second GIF instance starts from frame 0');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

testGifRestartV2(); 