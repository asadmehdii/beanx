import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function addAiVerdictFields() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Connecting to database...');
    
    // Read the migration SQL file
    const migrationPath = path.join(process.cwd(), 'migrations', 'add_ai_verdict_fields.sql');
    const migrationSql = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('Applying migration: add_ai_verdict_fields.sql');
    
    // Execute the migration
    await pool.query(migrationSql);
    
    console.log('✅ Migration applied successfully');
    
    // Verify the columns were added
    const columnsExist = await pool.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'videos' AND column_name IN ('ai_verdict', 'ai_score', 'ai_decision', 'ai_borderline', 'ai_reasons')
    `);
    
    console.log(`✅ Verified ${columnsExist.rowCount}/5 columns added`);
    
    // Verify the indexes were created
    const indexesExist = await pool.query(`
      SELECT indexname
      FROM pg_indexes
      WHERE tablename = 'videos' AND indexname IN ('idx_videos_ai_decision', 'idx_videos_ai_borderline')
    `);
    
    console.log(`✅ Verified ${indexesExist.rowCount}/2 indexes created`);
    
  } catch (error) {
    console.error('❌ Error applying migration:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

addAiVerdictFields(); 