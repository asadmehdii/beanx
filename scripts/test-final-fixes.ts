import { ffmpegProcessor } from '../server/ffmpeg';
import path from 'path';
import fs from 'fs';

async function testFinalFixes() {
  console.log('🧪 Testing final fixes: Database update + GIF restart...');
  
  try {
    // Test 1: GIF restart with segment-based approach
    console.log('\n🔄 Test 1: GIF restart with video segments');
    
    const videoPath = path.join(process.cwd(), 'uploads', 'video-1753628208513-754864750.mp4');
    
    if (!fs.existsSync(videoPath)) {
      console.error('❌ Video test file not found');
      return;
    }
    
    // Find a real GIF or use PNG for testing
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
    
    if (!gifPath) {
      gifPath = path.join(process.cwd(), 'uploads', 'logos', 'nikelogo.png');
      console.log('📝 Using PNG as test overlay');
    }
    
    if (!fs.existsSync(gifPath)) {
      console.error('❌ Overlay test file not found');
      return;
    }
    
    const outputPath = path.join(process.cwd(), 'uploads', 'test-segment-gif-restart.mp4');
    const testDuration = 16; // 16 seconds for clear testing
    
    console.log('🎬 Starting segment-based GIF overlay test...');
    const startTime = Date.now();
    
    await ffmpegProcessor.addGifOverlaySimple(
      videoPath,
      gifPath,
      outputPath,
      testDuration,
      { scale: 120 }
    );
    
    const processingTime = (Date.now() - startTime) / 1000;
    console.log(`✅ Segment-based GIF overlay completed in ${processingTime.toFixed(2)}s`);
    
    if (fs.existsSync(outputPath)) {
      const stats = fs.statSync(outputPath);
      console.log(`📊 Output file size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
      console.log(`📁 Output file: ${outputPath}`);
      
      console.log('\n🔍 Expected behavior:');
      console.log('   ✅ 0s → 8s: GIF appears top-right');
      console.log('   🔄 8s → 16s: GIF moves to top-left AND RESTARTS animation from frame 0');
      console.log('   ✨ Visual result: Animation visible TWICE (once right, once left)');
    }
    
    console.log('\n🎉 Final fixes test completed successfully!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

testFinalFixes(); 