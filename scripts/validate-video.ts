import dotenv from 'dotenv';
dotenv.config();

import { Command } from 'commander';
import { validateVideoSafety, revalidateAllVideosForBrand } from '../server/aiSafetyPipeline.js';

const program = new Command();

program
  .name('validate-video')
  .description('CLI tool for video safety validation')
  .version('1.0.0');

program
  .command('validate')
  .description('Validate a single video')
  .requiredOption('--video-id <id>', 'Video ID to validate')
  .requiredOption('--brand-id <id>', 'Brand ID for validation criteria')
  .action(async (options) => {
    try {
      const videoId = parseInt(options.videoId, 10);
      const brandId = parseInt(options.brandId, 10);
      
      if (isNaN(videoId) || isNaN(brandId)) {
        console.error('❌ Video ID and Brand ID must be valid numbers');
        process.exit(1);
      }
      
      console.log(`🔍 Validating video ${videoId} for brand ${brandId}...`);
      const result = await validateVideoSafety(videoId, brandId);
      
      console.log('\n✅ Validation complete!');
      console.log('📊 Result:');
      console.log(JSON.stringify(result, null, 2));
      
      process.exit(0);
    } catch (error) {
      console.error('❌ Validation failed:', error);
      process.exit(1);
    }
  });

program
  .command('revalidate-brand')
  .description('Revalidate all videos for a brand')
  .requiredOption('--brand-id <id>', 'Brand ID to revalidate')
  .action(async (options) => {
    try {
      const brandId = parseInt(options.brandId, 10);
      
      if (isNaN(brandId)) {
        console.error('❌ Brand ID must be a valid number');
        process.exit(1);
      }
      
      console.log(`🔍 Revalidating all videos for brand ${brandId}...`);
      const count = await revalidateAllVideosForBrand(brandId);
      
      console.log(`\n✅ Revalidation complete! Processed ${count} videos`);
      process.exit(0);
    } catch (error) {
      console.error('❌ Revalidation failed:', error);
      process.exit(1);
    }
  });

program.parse(process.argv);

// If no command is provided, show help
if (!process.argv.slice(2).length) {
  program.outputHelp();
} 