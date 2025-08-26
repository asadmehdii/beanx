import { db } from '../server/db';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration() {
  console.log('🔄 Running migration to add AI columns to videos table...');

  try {
    // Read the SQL file
    const sqlPath = path.join(__dirname, '../migrations/20250821_add_ai_columns.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    // Execute the SQL
    await db.execute(sql);

    console.log('✅ Migration completed successfully.');

    // Verify columns were added
    const result = await db.execute(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='videos' AND column_name LIKE 'ai_%'
    `);

    console.log(`✅ AI columns in videos table: ${result.rows.map(row => row.column_name).join(', ')}`);
  } catch (error) {
    console.error('❌ Migration failed:', error);
  } finally {
    // Close the database connection
    await db.end();
  }
}

runMigration(); 