import { db } from "../server/db";
import { sql } from "drizzle-orm";

async function testVideoPreview() {
  try {
    console.log("Fetching videos with processed URLs...");
    
    // Get all videos that have a processed URL
    const result = await db.execute(sql`
      SELECT 
        id, 
        filename, 
        url, 
        processed_url as "processedUrl"
      FROM videos
      WHERE processed_url IS NOT NULL
      ORDER BY id DESC
      LIMIT 5
    `);
    
    if (!result.rows || result.rows.length === 0) {
      console.log("No videos with processed URLs found");
      return;
    }
    
    console.log(`Found ${result.rows.length} videos with processed URLs:`);
    result.rows.forEach((video: any) => {
      console.log(`Video ID: ${video.id}`);
      console.log(`  Filename: ${video.filename}`);
      console.log(`  Original URL: ${video.url}`);
      console.log(`  Processed URL: ${video.processedUrl}`);
      console.log("---");
    });
    
    // Test fetching a specific video
    const videoId = result.rows[0].id;
    console.log(`Testing getVideoById for video ID ${videoId}...`);
    
    const videoResult = await db.execute(sql`
      SELECT 
        id, 
        user_id as "userId", 
        filename, 
        url, 
        processed_url as "processedUrl",
        thumbnail_url as "thumbnailUrl", 
        overlay_position as "overlayPosition", 
        overlay_size as "overlaySize", 
        brand_id as "brandId",
        created_at as "createdAt",
        overlay_x as "overlayX",
        overlay_y as "overlayY",
        custom_positioning as "customPositioning"
      FROM videos
      WHERE id = ${videoId}
    `);
    
    if (!videoResult.rows || videoResult.rows.length === 0) {
      console.log(`No video found with ID ${videoId}`);
      return;
    }
    
    console.log("Video details:");
    console.log(JSON.stringify(videoResult.rows[0], null, 2));
    
  } catch (error) {
    console.error("Error testing video preview:", error);
  }
}

// Run the test
testVideoPreview()
  .then(() => {
    console.log("Test completed");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Test failed:", error);
    process.exit(1);
  }); 