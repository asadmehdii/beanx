import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';

async function runMigration() {
  try {
    console.log('Running migration to add missing columns...');
    
    // Vérifier si la colonne ai_prompt existe déjà dans la table brands
    const columnExists = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'brands' AND column_name = 'ai_prompt'
      );
    `);
    
    if (!columnExists[0]?.exists) {
      console.log('Adding ai_prompt column to brands table...');
      await db.execute(sql`ALTER TABLE "brands" ADD COLUMN IF NOT EXISTS "ai_prompt" TEXT;`);
      console.log('Column added successfully.');
    } else {
      console.log('Column ai_prompt already exists in brands table.');
    }
    
    console.log('Migration completed successfully.');
  } catch (error) {
    console.error('Error running migration:', error);
  } finally {
    process.exit(0);
  }
}

runMigration(); 