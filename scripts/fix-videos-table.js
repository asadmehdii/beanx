import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function fixVideosTable() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Connecting to database...');
    
    // Vérifier si la colonne overlay_x existe
    console.log('Checking if overlay_x column exists...');
    const overlayXExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='videos' AND column_name='overlay_x'
    `);
    
    // Si la colonne n'existe pas, l'ajouter
    if (overlayXExists.rowCount === 0) {
      console.log('Adding overlay_x column...');
      await pool.query(`
        ALTER TABLE videos ADD COLUMN overlay_x INTEGER DEFAULT 20;
      `);
      console.log('✅ overlay_x column added');
    } else {
      console.log('✅ overlay_x column already exists');
    }
    
    // Vérifier si la colonne overlay_y existe
    console.log('Checking if overlay_y column exists...');
    const overlayYExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='videos' AND column_name='overlay_y'
    `);
    
    // Si la colonne n'existe pas, l'ajouter
    if (overlayYExists.rowCount === 0) {
      console.log('Adding overlay_y column...');
      await pool.query(`
        ALTER TABLE videos ADD COLUMN overlay_y INTEGER DEFAULT 20;
      `);
      console.log('✅ overlay_y column added');
    } else {
      console.log('✅ overlay_y column already exists');
    }
    
    // Vérifier si la colonne custom_positioning existe
    console.log('Checking if custom_positioning column exists...');
    const customPositioningExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='videos' AND column_name='custom_positioning'
    `);
    
    // Si la colonne n'existe pas, l'ajouter
    if (customPositioningExists.rowCount === 0) {
      console.log('Adding custom_positioning column...');
      await pool.query(`
        ALTER TABLE videos ADD COLUMN custom_positioning BOOLEAN DEFAULT FALSE;
      `);
      console.log('✅ custom_positioning column added');
    } else {
      console.log('✅ custom_positioning column already exists');
    }
    
    // Vérifier la structure de la table videos
    console.log('\nChecking videos table structure...');
    const tableStructure = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name='videos'
      ORDER BY ordinal_position;
    `);
    
    console.log('Videos table structure:');
    tableStructure.rows.forEach((column) => {
      console.log(`- ${column.column_name}: ${column.data_type}`);
    });
    
  } catch (error) {
    console.error('❌ Error fixing videos table:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

fixVideosTable(); 