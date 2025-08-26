import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function addMissingBrandFields() {
  try {
    console.log('Adding missing fields to brands table...');
    
    await db.execute(sql`
      -- Add slug field
      ALTER TABLE brands ADD COLUMN IF NOT EXISTS slug TEXT;
      
      -- Add default_cpm field if it doesn't exist
      ALTER TABLE brands ADD COLUMN IF NOT EXISTS default_cpm INTEGER DEFAULT 100000;
      
      -- Add criteria fields if they don't exist
      ALTER TABLE brands ADD COLUMN IF NOT EXISTS criteria_required TEXT;
      ALTER TABLE brands ADD COLUMN IF NOT EXISTS criteria_may_include TEXT;
      ALTER TABLE brands ADD COLUMN IF NOT EXISTS brand_prompt TEXT;
      
      -- Create index on slug
      CREATE INDEX IF NOT EXISTS idx_brands_slug ON brands(slug);
      
      -- Update existing brands to have a slug
      UPDATE brands SET slug = LOWER(REPLACE(name, ' ', '-')) WHERE slug IS NULL;
    `);
    
    console.log('✅ Added missing fields to brands table successfully');
  } catch (error) {
    console.error('❌ Error adding fields to brands table:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

addMissingBrandFields(); 