import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();
neonConfig.webSocketConstructor = ws;

// Get the directory name
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function updateAiSafetyFields() {
  console.log('🔄 Updating AI safety fields in database...');
  
  // Create database connection
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });
  
  try {
    // Read the SQL file
    const sqlFilePath = path.join(__dirname, '..', 'migrations', 'update_ai_safety_fields.sql');
    const sql = fs.readFileSync(sqlFilePath, 'utf8');
    
    // Execute the SQL
    console.log('🔄 Applying migration...');
    await pool.query(sql);
    
    // Verify the changes
    console.log('✅ Migration applied successfully!');
    
    // Check if the columns were added
    const columnsResult = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'videos' 
      AND column_name IN ('ai_verdict', 'safety_confidence');
    `);
    
    console.log(`✅ Found ${columnsResult.rowCount} new columns`);
    
    // Check if the status enum was updated
    const statusEnum = await pool.query(`
      SELECT enumlabel
      FROM pg_enum
      JOIN pg_type ON pg_enum.enumtypid = pg_type.oid
      WHERE pg_type.typname = 'video_status_enum';
    `);
    
    if (statusEnum && statusEnum.rowCount) {
      const statusValues = statusEnum.rows.map((r: any) => r.enumlabel);
      console.log(`✅ Status enum values: ${statusValues.join(', ')}`);
      
      // Check if 'review' and 'rejected' are in the enum
      if (statusValues.includes('review') && statusValues.includes('rejected')) {
        console.log('✅ Status enum updated successfully!');
      } else {
        console.warn('⚠️ Status enum may not have been updated correctly');
      }
    } else {
      console.warn('⚠️ Could not verify status enum');
    }
    
    // Check if old columns were dropped
    const oldColumnsResult = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'videos' 
      AND column_name IN ('ai_analysis_status', 'ai_analysis_reason', 'ai_analysis_details', 'ai_score', 'ai_decision', 'ai_borderline', 'ai_reasons');
    `);
    
    if (oldColumnsResult.rowCount === 0) {
      console.log('✅ Old columns were dropped successfully!');
    } else {
      console.warn(`⚠️ Some old columns still exist: ${oldColumnsResult.rows.map((r: any) => r.column_name).join(', ')}`);
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

updateAiSafetyFields()
  .then(() => {
    console.log('✅ AI safety fields update complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Failed to update AI safety fields:', error);
    process.exit(1);
  }); 