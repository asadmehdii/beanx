import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function addAiAnalysisColumns() {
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
    
    if (columnsExist.rowCount === 3) {
      console.log('✅ AI analysis columns already exist');
      return;
    }
    
    // Ajouter les colonnes manquantes
    console.log('Adding AI analysis columns to videos table...');
    
    // Vérifier et ajouter ai_analysis_status
    if (!columnsExist.rows.some(row => row.column_name === 'ai_analysis_status')) {
      await pool.query(`
        ALTER TABLE videos
        ADD COLUMN ai_analysis_status TEXT
      `);
      console.log('✅ Added ai_analysis_status column');
    }
    
    // Vérifier et ajouter ai_analysis_reason
    if (!columnsExist.rows.some(row => row.column_name === 'ai_analysis_reason')) {
      await pool.query(`
        ALTER TABLE videos
        ADD COLUMN ai_analysis_reason TEXT
      `);
      console.log('✅ Added ai_analysis_reason column');
    }
    
    // Vérifier et ajouter ai_analysis_details
    if (!columnsExist.rows.some(row => row.column_name === 'ai_analysis_details')) {
      await pool.query(`
        ALTER TABLE videos
        ADD COLUMN ai_analysis_details JSONB
      `);
      console.log('✅ Added ai_analysis_details column');
    }
    
    console.log('✅ AI analysis columns added successfully');
    
  } catch (error) {
    console.error('❌ Error adding AI analysis columns:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

addAiAnalysisColumns(); 