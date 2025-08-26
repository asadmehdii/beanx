import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function addSponsorColumns() {
  try {
    console.log('🔧 Adding missing columns to brands table...');

    // Add banned_words column
    try {
      await db.execute(sql`
        ALTER TABLE brands 
        ADD COLUMN IF NOT EXISTS banned_words TEXT
      `);
      console.log('✅ Added banned_words column');
    } catch (error) {
      console.log('ℹ️ banned_words column already exists or error:', error);
    }

    // Add required_visuals column
    try {
      await db.execute(sql`
        ALTER TABLE brands 
        ADD COLUMN IF NOT EXISTS required_visuals TEXT
      `);
      console.log('✅ Added required_visuals column');
    } catch (error) {
      console.log('ℹ️ required_visuals column already exists or error:', error);
    }

    // Add active column
    try {
      await db.execute(sql`
        ALTER TABLE brands 
        ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true
      `);
      console.log('✅ Added active column');
    } catch (error) {
      console.log('ℹ️ active column already exists or error:', error);
    }

    // Update existing brands to have active = true if null
    try {
      await db.execute(sql`
        UPDATE brands 
        SET active = true 
        WHERE active IS NULL
      `);
      console.log('✅ Updated existing brands to active = true');
    } catch (error) {
      console.log('ℹ️ Error updating active column:', error);
    }

    console.log('🎉 Sponsor columns migration completed successfully!');
  } catch (error) {
    console.error('❌ Error adding sponsor columns:', error);
    throw error;
  }
}

// Run the migration
addSponsorColumns()
  .then(() => {
    console.log('✅ Migration completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }); 
 
 
 
 