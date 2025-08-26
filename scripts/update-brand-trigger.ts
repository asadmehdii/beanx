#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db.js';
import { sql } from 'drizzle-orm';

async function updateBrandTrigger() {
  console.log("🔧 Mise à jour du trigger propagate_brand_id");
  
  try {
    // 1. Supprimer l'ancien trigger
    console.log("1️⃣ Suppression de l'ancien trigger");
    
    await db.execute(sql`
      DROP TRIGGER IF EXISTS ensure_brand_id ON published_videos;
      DROP TRIGGER IF EXISTS propagate_brand_id_trigger ON published_videos;
    `);
    
    console.log("✅ Anciens triggers supprimés");
    
    // 2. Créer la nouvelle fonction de trigger plus tolérante
    console.log("2️⃣ Création de la nouvelle fonction de trigger");
    
    await db.execute(sql`
      CREATE OR REPLACE FUNCTION propagate_brand_id()
      RETURNS TRIGGER AS $$
      BEGIN
        -- Si brand_id est NULL dans published_videos, essayer de le récupérer depuis videos
        IF NEW.brand_id IS NULL AND NEW.video_id IS NOT NULL THEN
          -- Récupérer le brand_id depuis videos
          SELECT brand_id INTO NEW.brand_id FROM videos WHERE id = NEW.video_id;
          
          -- Si on n'a toujours pas de brand_id, utiliser une marque par défaut
          -- au lieu de lever une erreur
          IF NEW.brand_id IS NULL THEN
            -- Chercher une marque par défaut (BeanX ou Default)
            SELECT id INTO NEW.brand_id FROM brands WHERE name = 'BeanX' OR name = 'Default' LIMIT 1;
            
            -- Si aucune marque par défaut n'est trouvée, logger l'avertissement mais continuer
            IF NEW.brand_id IS NULL THEN
              RAISE WARNING 'No brand_id available for published_video (video_id: %). Using NULL but this should be fixed.', NEW.video_id;
            ELSE
              RAISE NOTICE 'Using default brand (ID: %) for published_video (video_id: %)', NEW.brand_id, NEW.video_id;
            END IF;
          END IF;
        END IF;
        
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    
    console.log("✅ Nouvelle fonction propagate_brand_id créée");
    
    // 3. Créer le nouveau trigger
    console.log("3️⃣ Création du nouveau trigger");
    
    await db.execute(sql`
      CREATE TRIGGER propagate_brand_id_trigger
      BEFORE INSERT OR UPDATE ON published_videos
      FOR EACH ROW
      EXECUTE FUNCTION propagate_brand_id();
    `);
    
    console.log("✅ Nouveau trigger propagate_brand_id_trigger créé");
    
    // 4. Vérifier que le trigger fonctionne avec un test
    console.log("4️⃣ Test du nouveau trigger");
    
    // Trouver une vidéo existante
    const testVideo = await db.execute(sql`
      SELECT id, user_id FROM videos LIMIT 1
    `);
    
    if (testVideo.rows?.length > 0) {
      const videoId = testVideo.rows[0].id;
      const userId = testVideo.rows[0].user_id;
      
      // Insérer une vidéo publiée de test
      const testInsert = await db.execute(sql`
        INSERT INTO published_videos 
        (video_id, user_id, title, description, platform, post_id, post_url, status) 
        VALUES 
        (${videoId}, ${userId}, 'Test Trigger', 'Test du nouveau trigger', 'test', 'test123', 'http://example.com/test', 'Test')
        RETURNING id, video_id, brand_id
      `);
      
      console.log("✅ Résultat du test:");
      console.table(testInsert.rows);
      
      // Supprimer la vidéo de test
      await db.execute(sql`
        DELETE FROM published_videos 
        WHERE title = 'Test Trigger' AND status = 'Test'
      `);
      
      console.log("✅ Vidéo de test supprimée");
    } else {
      console.log("⚠️ Pas de vidéo disponible pour le test");
    }
    
    console.log("🎉 Mise à jour du trigger terminée avec succès!");
    
  } catch (error) {
    console.error("❌ Erreur lors de la mise à jour du trigger:", error);
    process.exit(1);
  }
}

updateBrandTrigger()
  .then(() => {
    console.log("✅ Script terminé");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Erreur non gérée:", error);
    process.exit(1);
  }); 