import { db } from '../server/db';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Pour remplacer __dirname dans ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration() {
  try {
    console.log('Running migration to add creator validation fields...');
    
    // Lire le fichier SQL de migration
    const sqlPath = path.join(__dirname, '../migrations/add_creator_validation_fields.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    
    // Exécuter le SQL
    await db.execute(sql);
    
    console.log('Creator validation migration completed successfully!');
  } catch (error) {
    console.error('Error executing creator validation migration:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

runMigration(); 