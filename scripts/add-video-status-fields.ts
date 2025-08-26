import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function addVideoStatusFields() {
  try {
    console.log('Ajout des champs de statut à la table videos...');
    
    await db.execute(sql`
      -- Ajouter le champ status avec les états possibles
      ALTER TABLE videos ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'processing';
      
      -- Ajouter le champ external_url pour stocker l'URL YouTube/TikTok
      ALTER TABLE videos ADD COLUMN IF NOT EXISTS external_url TEXT;
      
      -- Ajouter le champ cleanup_at pour la planification du nettoyage
      ALTER TABLE videos ADD COLUMN IF NOT EXISTS cleanup_at TIMESTAMP;
      
      -- Mettre à jour les vidéos existantes avec processedUrl vers le statut 'ready'
      UPDATE videos 
      SET status = 'ready' 
      WHERE processed_url IS NOT NULL AND status = 'processing';
      
      -- Créer un index sur le champ status pour des recherches efficaces
      CREATE INDEX IF NOT EXISTS idx_videos_status ON videos(status);
      
      -- Créer un index sur cleanup_at pour le worker de nettoyage
      CREATE INDEX IF NOT EXISTS idx_videos_cleanup_at ON videos(cleanup_at);
    `);
    
    console.log('✅ Champs de statut ajoutés avec succès à la table videos');
  } catch (error) {
    console.error('❌ Erreur lors de l\'ajout des champs de statut:', error);
    process.exit(1);
  }
}

addVideoStatusFields()
  .then(() => {
    console.log('Migration terminée avec succès');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Erreur lors de la migration:', error);
    process.exit(1);
  }); 