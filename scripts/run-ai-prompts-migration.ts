import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration() {
  try {
    console.log('Running AI prompts migration...');
    
    // Lire le fichier SQL
    const sqlPath = path.join(__dirname, '..', 'migrations', 'add_ai_prompts_table.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');
    
    // Exécuter le SQL
    await db.execute(sql.raw(sqlContent));
    
    console.log('✅ AI prompts migration completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error running AI prompts migration:', error);
    process.exit(1);
  }
}

runMigration(); 