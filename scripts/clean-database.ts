import { db } from "../server/db";
import { sql } from "drizzle-orm";

async function cleanDatabase() {
  try {
    console.log("🧹 Cleaning database...");
    
    // Delete all published videos
    const result = await db.execute(sql`DELETE FROM published_videos`);
    console.log("✅ All published videos deleted from database");
    
    // Optional: Delete all videos from the videos table as well
    // Uncomment the next line if you want to delete all videos too
    // await db.execute(sql`DELETE FROM videos`);
    // console.log("✅ All videos deleted from database");
    
    console.log("🎉 Database cleanup completed successfully!");
  } catch (error) {
    console.error("❌ Error cleaning database:", error);
  } finally {
    process.exit(0);
  }
}

cleanDatabase(); 