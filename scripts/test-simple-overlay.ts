import { ffmpegProcessor } from '../server/ffmpeg';
import path from 'path';
import fs from 'fs';

/**
 * Script de test pour l'overlay simple et fiable
 */
async function testSimpleOverlay() {
  console.log('🧪 Testing Simple Overlay System...');
  
  // Vérifier que les fichiers de test existent
  const testVideoPath = path.join(process.cwd(), 'uploads', 'video-test.mp4');
  const testLogoPath = path.join(process.cwd(), 'uploads/logos', 'loreallogo.png');
  const outputPath = path.join(process.cwd(), 'uploads', 'test-output.mp4');
  
  console.log('📁 Checking test files...');
  console.log('Video exists:', fs.existsSync(testVideoPath));
  console.log('Logo exists:', fs.existsSync(testLogoPath));
  
  if (!fs.existsSync(testLogoPath)) {
    console.log('❌ No test logo found. Please upload a video first to test.');
    return;
  }
  
  try {
    console.log('\n🎬 Testing simple overlay...');
    
    // Utiliser la dernière vidéo uploadée comme test
    const uploadsDir = path.join(process.cwd(), 'uploads');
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
    
    const testVideo = videoFiles[0];
    console.log(`🎥 Using test video: ${testVideo.name}`);
    
    // Test de l'overlay simple
    await ffmpegProcessor.addOverlay(
      testVideo.path,
      testLogoPath,
      outputPath,
      15, // x position
      15, // y position  
      120 // scale
    );
    
    console.log('✅ Simple overlay test completed!');
    console.log(`📁 Output saved to: ${outputPath}`);
    
    // Vérifier que le fichier de sortie existe
    if (fs.existsSync(outputPath)) {
      const stats = fs.statSync(outputPath);
      console.log(`📊 Output file size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
      console.log('🎉 Overlay test SUCCESSFUL!');
    } else {
      console.log('❌ Output file not created');
    }
    
  } catch (error) {
    console.error('❌ Overlay test FAILED:', error);
  }
}

// Exécuter le test
testSimpleOverlay()
  .then(() => {
    console.log('\n✅ Test completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  }); 