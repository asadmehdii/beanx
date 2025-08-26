import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function fixAiAnalysisColumns() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Connecting to database...');
    
    // Vérifier si les colonnes existent déjà
    console.log('Checking if AI analysis columns exist...');
    const columnsExist = await pool.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'videos' AND column_name IN ('ai_analysis_status', 'ai_analysis_reason', 'ai_analysis_details')
    `);
    
    const existingColumns = columnsExist.rows.map(row => row.column_name);
    console.log('Existing columns:', existingColumns);
    
    // Ajouter les colonnes manquantes
    if (!existingColumns.includes('ai_analysis_status')) {
      console.log('Adding ai_analysis_status column...');
      await pool.query(`
        ALTER TABLE videos
        ADD COLUMN ai_analysis_status TEXT
      `);
      console.log('✅ Added ai_analysis_status column');
    } else {
      console.log('✅ ai_analysis_status column already exists');
    }
    
    if (!existingColumns.includes('ai_analysis_reason')) {
      console.log('Adding ai_analysis_reason column...');
      await pool.query(`
        ALTER TABLE videos
        ADD COLUMN ai_analysis_reason TEXT
      `);
      console.log('✅ Added ai_analysis_reason column');
    } else {
      console.log('✅ ai_analysis_reason column already exists');
    }
    
    if (!existingColumns.includes('ai_analysis_details')) {
      console.log('Adding ai_analysis_details column...');
      await pool.query(`
        ALTER TABLE videos
        ADD COLUMN ai_analysis_details JSONB
      `);
      console.log('✅ Added ai_analysis_details column');
    } else {
      console.log('✅ ai_analysis_details column already exists');
    }
    
    console.log('✅ AI analysis columns check complete');
    
  } catch (error) {
    console.error('❌ Error fixing AI analysis columns:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

fixAiAnalysisColumns(); 