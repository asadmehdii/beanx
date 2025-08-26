import { db } from "../server/db";
import { sql } from "drizzle-orm";

async function addProcessedUrlColumn() {
  try {
    console.log("Checking if processedUrl column exists in videos table...");
    
    // Check if the column already exists
    const checkResult = await db.execute(sql`
      SELECT 1 
      FROM information_schema.columns 
      WHERE table_name = 'videos' AND column_name = 'processed_url'
    `);
    
    if (checkResult.rows && checkResult.rows.length > 0) {
      console.log("✅ The processedUrl column already exists in videos table");
      return;
    }
    
    console.log("Adding processedUrl column to videos table...");
    
    // Add the column if it doesn't exist
    await db.execute(sql`
      ALTER TABLE "videos" ADD COLUMN "processed_url" TEXT
    `);
    
    console.log("✅ Successfully added processedUrl column to videos table");
  } catch (error) {
    console.error("❌ Failed to add processedUrl column:", error);
    throw error;
  }
}

// Run the migration
addProcessedUrlColumn()
  .then(() => {
    console.log("Migration completed successfully");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Migration failed:", error);
    process.exit(1);
  }); 