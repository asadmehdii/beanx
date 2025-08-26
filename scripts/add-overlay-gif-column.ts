import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Pour remplacer __dirname dans ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration() {
  try {
    console.log('Running migration to add overlay_gif_url column to brands table...');
    
    // Vérifier si la colonne existe déjà
    const columnExists = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'brands' AND column_name = 'overlay_gif_url'
      );
    `);
    
    if (!columnExists[0]?.exists) {
      console.log('Adding overlay_gif_url column to brands table...');
      
      // Lire et exécuter le fichier SQL de migration
      const sqlPath = path.join(__dirname, '../migrations/add_overlay_gif_column.sql');
      const sqlContent = fs.readFileSync(sqlPath, 'utf8');
      
      // Exécuter le SQL
      await db.execute(sql.raw(sqlContent));
      
      console.log('✅ overlay_gif_url column added successfully.');
    } else {
      console.log('ℹ️ overlay_gif_url column already exists in brands table.');
    }
    
    console.log('✅ Overlay GIF migration completed successfully!');
  } catch (error) {
    console.error('❌ Error executing overlay GIF migration:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Exécuter la migration
runMigration(); 
 
 
 
 