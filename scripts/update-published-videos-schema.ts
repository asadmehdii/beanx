import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function updatePublishedVideosSchema() {
  try {
    console.log('Mise à jour du schéma de la table published_videos...');
    
    // 1. Ajouter les colonnes manquantes si elles n'existent pas déjà
    await db.execute(sql`
      -- Ajouter external_video_id (peut être différent de postId)
      ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS external_video_id TEXT;
      
      -- Ajouter external_url (URL pérenne vers la vidéo)
      ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS external_url TEXT;
      
      -- Ajouter likes (pour le tri)
      ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS likes INTEGER DEFAULT 0;
      
      -- Ajouter comments (pour les statistiques)
      ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS comments INTEGER DEFAULT 0;
      
      -- Renommer publishedAt en posted_at pour cohérence
      -- (Vérifier d'abord si la colonne posted_at n'existe pas déjà)
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'published_videos' AND column_name = 'posted_at'
        ) THEN
          ALTER TABLE published_videos RENAME COLUMN published_at TO posted_at;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        -- Si une erreur se produit (par exemple si la colonne n'existe pas), ne rien faire
      END $$;
      
      -- Si le renommage a échoué, créer la colonne posted_at
      ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS posted_at TIMESTAMP DEFAULT NOW();
      
      -- Ajouter created_at et updated_at si elles n'existent pas
      ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();
      ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW();
    `);
    
    console.log('✅ Colonnes ajoutées avec succès');
    
    // 2. Créer les index nécessaires
    await db.execute(sql`
      -- Index sur brand_id
      CREATE INDEX IF NOT EXISTS idx_published_videos_brand_id ON published_videos(brand_id);
      
      -- Index sur user_id
      CREATE INDEX IF NOT EXISTS idx_published_videos_user_id ON published_videos(user_id);
      
      -- Index composite sur platform et posted_at
      CREATE INDEX IF NOT EXISTS idx_published_videos_platform_posted_at ON published_videos(platform, posted_at DESC);
    `);
    
    console.log('✅ Index créés avec succès');
    
    // 3. Backfill des données manquantes
    await db.execute(sql`
      -- Remplir external_video_id depuis postId s'il est NULL
      UPDATE published_videos 
      SET external_video_id = post_id 
      WHERE external_video_id IS NULL;
      
      -- Remplir external_url depuis postUrl s'il est NULL
      UPDATE published_videos 
      SET external_url = post_url 
      WHERE external_url IS NULL;
      
      -- Remplir posted_at depuis publishedAt si nécessaire
      UPDATE published_videos 
      SET posted_at = published_at 
      WHERE posted_at IS NULL AND published_at IS NOT NULL;
      
      -- Remplir brand_id depuis videos.brand_id si NULL
      UPDATE published_videos pv
      SET brand_id = v.brand_id
      FROM videos v
      WHERE pv.video_id = v.id AND pv.brand_id IS NULL AND v.brand_id IS NOT NULL;
    `);
    
    console.log('✅ Backfill des données réalisé avec succès');
    
    // 4. Ajouter une contrainte NOT NULL sur brand_id (après le backfill)
    // Vérifier d'abord s'il reste des NULL
    const nullBrandIdCount = await db.execute(sql`
      SELECT COUNT(*) as count FROM published_videos WHERE brand_id IS NULL
    `);
    
    const count = parseInt(nullBrandIdCount.rows[0].count);
    if (count > 0) {
      console.warn(`⚠️ Attention: ${count} vidéos publiées ont encore brand_id NULL. La contrainte NOT NULL ne sera pas ajoutée.`);
    } else {
      await db.execute(sql`
        ALTER TABLE published_videos ALTER COLUMN brand_id SET NOT NULL;
      `);
      console.log('✅ Contrainte NOT NULL ajoutée sur brand_id');
    }
    
    // 5. Ajouter une contrainte de clé étrangère sur brand_id si elle n'existe pas
    await db.execute(sql`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE constraint_name = 'published_videos_brand_id_fkey'
        ) THEN
          ALTER TABLE published_videos 
          ADD CONSTRAINT published_videos_brand_id_fkey 
          FOREIGN KEY (brand_id) REFERENCES brands(id);
        END IF;
      END $$;
    `);
    
    console.log('✅ Contrainte de clé étrangère ajoutée sur brand_id');
    
    // 6. Ajouter un trigger pour maintenir updated_at à jour
    await db.execute(sql`
      CREATE OR REPLACE FUNCTION update_published_videos_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      
      DROP TRIGGER IF EXISTS set_published_videos_updated_at ON published_videos;
      
      CREATE TRIGGER set_published_videos_updated_at
      BEFORE UPDATE ON published_videos
      FOR EACH ROW
      EXECUTE FUNCTION update_published_videos_updated_at();
    `);
    
    console.log('✅ Trigger pour updated_at créé avec succès');
    
    console.log('✅ Mise à jour du schéma de published_videos terminée avec succès');
  } catch (error) {
    console.error('❌ Erreur lors de la mise à jour du schéma:', error);
    process.exit(1);
  }
}

updatePublishedVideosSchema()
  .then(() => {
    console.log('Migration terminée');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Erreur lors de la migration:', error);
    process.exit(1);
  }); 