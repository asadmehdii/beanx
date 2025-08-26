import { validateVideoWithPipeline } from '../server/videoValidationPipeline';
import path from 'path';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Test script to directly test the video validation pipeline
 * Usage: npm run tsx scripts/test-vision-validation.ts <path-to-video-file>
 */
async function main() {
  // Get video path from command line argument or use a default
  const videoPathArg = process.argv[2];
  
  if (!videoPathArg) {
    console.error('❌ Please provide a path to a video file');
    console.error('Usage: npm run tsx scripts/test-vision-validation.ts <video-file-path>');
    process.exit(1);
  }
  
  const videoPath = path.resolve(process.cwd(), videoPathArg);
  console.log(`🎬 Testing improved video validation pipeline with file: ${videoPath}`);
  
  // Log environment configuration
  console.log('\n=== Configuration ===');
  console.log(`VISION_CONFIDENCE_THRESHOLD: ${process.env.VISION_CONFIDENCE_THRESHOLD || '0.85'}`);
  console.log(`VISION_LOW_CONFIDENCE_THRESHOLD: ${process.env.VISION_LOW_CONFIDENCE_THRESHOLD || '0.7'}`);
  console.log(`KEEP_FRAMES_FOR_AUDIT: ${process.env.KEEP_FRAMES_FOR_AUDIT || 'false'}`);
  console.log(`GEMINI_API_KEY: ${process.env.GEMINI_API_KEY ? '✓ Set' : '✗ Missing'}`);
  console.log(`GOOGLE_CLOUD_KEY_FILE: ${process.env.GOOGLE_CLOUD_KEY_FILE || '(not set)'}`);
  
  try {
    // Use L'Oréal sponsor ID (5)
    const sponsorId = 5;
    console.log(`🎯 Testing with sponsor ID: ${sponsorId} (L'Oréal)`);
    
    // Start the validation process
    console.log('🚀 Starting validation...');
    const result = await validateVideoWithPipeline(videoPath, sponsorId);
    
    // Display result
    console.log('\n=== Validation Results ===');
    console.log(`Status: ${result.status}`);
    console.log(`Reason: ${result.reason}`);
    
    if (result.details) {
      console.log('\n=== Match Details ===');
      console.log(`Audio match: ${result.details.audioMatch}`);
      console.log(`Vision match: ${result.details.visionMatch}`);
      console.log(`Gemini match: ${result.details.geminiMatch}`);
      
      if (result.details.transcriptKeywords && result.details.transcriptKeywords.length > 0) {
        console.log(`\nTranscript keywords: ${result.details.transcriptKeywords.join(', ')}`);
      }
      
      // Show frame-by-frame results
      if ((result.details as any).frameResults && (result.details as any).frameResults.length > 0) {
        console.log('\n=== Frame Results ===');
        (result.details as any).frameResults.forEach((frame: any, index: number) => {
          console.log(`Frame ${index + 1}:`);
          console.log(`- Vision match: ${frame.visionMatch || false}`);
          console.log(`- Gemini match: ${frame.geminiMatch || false}`);
        });
      }
      
      // Show explanations
      if (result.details.explanations) {
        console.log('\n=== Explanations ===');
        
        if (result.details.explanations.audio) {
          console.log('\n📝 Audio Analysis:');
          console.log(result.details.explanations.audio);
        }
        
        if (result.details.explanations.vision && result.details.explanations.vision.length > 0) {
          console.log('\n📝 Vision API Analysis:');
          result.details.explanations.vision.forEach(explanation => {
            console.log(explanation);
          });
        }
        
        if (result.details.explanations.gemini && result.details.explanations.gemini.length > 0) {
          console.log('\n📝 Gemini Analysis:');
          result.details.explanations.gemini.forEach(explanation => {
            console.log(explanation);
          });
        }
      }
    }
    
    console.log('\n✅ Test completed');
  } catch (error) {
    console.error('❌ Error during test:', error);
  }
}

// Execute the main function
main().catch(err => {
  console.error('Unhandled error:', err);
  process.exit(1);
}); 