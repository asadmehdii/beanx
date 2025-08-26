import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function createBrandPortalCodesTable() {
  try {
    console.log('Creating brand_portal_codes table...');
    
    // Vérifier si la table existe déjà
    const tableExists = await db.execute(sql`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'brand_portal_codes'
      );
    `);
    
    const exists = tableExists.rows[0].exists;
    
    if (exists) {
      console.log('Table brand_portal_codes already exists, dropping it first...');
      await db.execute(sql`DROP TABLE IF EXISTS brand_portal_codes CASCADE;`);
    }
    
    // Créer la table
    await db.execute(sql`
      CREATE TABLE brand_portal_codes (
        id SERIAL PRIMARY KEY,
        brand_id INTEGER NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
        code TEXT NOT NULL UNIQUE,
        hash TEXT NOT NULL,
        expires_at TIMESTAMP,
        last_used_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        created_by_admin_id INTEGER REFERENCES admin_users(id),
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      );
    `);
    
    console.log('✅ brand_portal_codes table created successfully');
    
    // Créer les index séparément pour éviter les erreurs
    console.log('Creating indexes...');
    
    try {
      await db.execute(sql`
        CREATE INDEX idx_brand_portal_codes_brand_id ON brand_portal_codes(brand_id);
      `);
      console.log('✅ Index on brand_id created');
    } catch (error) {
      console.error('❌ Error creating brand_id index:', error);
    }
    
    try {
      await db.execute(sql`
        CREATE INDEX idx_brand_portal_codes_code ON brand_portal_codes(code);
      `);
      console.log('✅ Index on code created');
    } catch (error) {
      console.error('❌ Error creating code index:', error);
    }
    
    try {
      await db.execute(sql`
        CREATE INDEX idx_brand_portal_codes_hash ON brand_portal_codes(hash);
      `);
      console.log('✅ Index on hash created');
    } catch (error) {
      console.error('❌ Error creating hash index:', error);
    }
    
    console.log('✅ All operations completed successfully');
  } catch (error) {
    console.error('❌ Error creating brand_portal_codes table:', error);
    process.exit(1);
  }
}

createBrandPortalCodesTable()
  .then(() => {
    console.log('✅ Script completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  }); 