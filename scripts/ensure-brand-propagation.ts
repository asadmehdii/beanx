#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db.js';
import { sql } from 'drizzle-orm';

async function main() {
  console.log("🔧 Mise en place du système de propagation du brand_id");
  
  // 1. Vérifier la structure de la table published_videos
  console.log("\n1️⃣ Vérification de la structure de la table published_videos");
  try {
    const checkBrandIdColumn = await db.execute(sql`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'published_videos' AND column_name = 'brand_id'
    `);
    
    if ((checkBrandIdColumn as any).rows?.length > 0) {
      console.log("✅ La colonne brand_id existe dans la table published_videos");
      console.table((checkBrandIdColumn as any).rows);
    } else {
      console.log("❌ La colonne brand_id n'existe pas dans la table published_videos");
      
      // Ajouter la colonne si elle n'existe pas
      await db.execute(sql`
        ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS brand_id INTEGER;
        ALTER TABLE published_videos ADD CONSTRAINT IF NOT EXISTS published_videos_brand_fk 
        FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL;
      `);
      console.log("✅ Colonne brand_id ajoutée à la table published_videos");
    }
  } catch (error) {
    console.error("❌ Erreur lors de la vérification de la structure:", error);
  }
  
  // 2. Créer un déclencheur (trigger) pour propager automatiquement le brand_id
  console.log("\n2️⃣ Création d'un déclencheur pour propager le brand_id");
  try {
    // Supprimer le trigger s'il existe déjà
    await db.execute(sql`
      DROP TRIGGER IF EXISTS propagate_brand_id_trigger ON published_videos;
    `);
    
    // Créer la fonction qui sera appelée par le trigger
    await db.execute(sql`
      CREATE OR REPLACE FUNCTION propagate_brand_id()
      RETURNS TRIGGER AS $$
      BEGIN
        -- Si le brand_id est NULL et que video_id est défini, récupérer le brand_id de la vidéo
        IF NEW.brand_id IS NULL AND NEW.video_id IS NOT NULL AND NEW.video_id > 0 THEN
          SELECT brand_id INTO NEW.brand_id FROM videos WHERE id = NEW.video_id;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    
    // Créer le trigger
    await db.execute(sql`
      CREATE TRIGGER propagate_brand_id_trigger
      BEFORE INSERT OR UPDATE ON published_videos
      FOR EACH ROW
      EXECUTE FUNCTION propagate_brand_id();
    `);
    
    console.log("✅ Trigger de propagation du brand_id créé avec succès");
  } catch (error) {
    console.error("❌ Erreur lors de la création du trigger:", error);
  }
  
  // 3. Tester le trigger avec une insertion fictive
  console.log("\n3️⃣ Test du trigger avec une insertion fictive");
  try {
    // Trouver une vidéo avec un brand_id
    const testVideo = await db.execute(sql`
      SELECT id, brand_id, user_id FROM videos 
      WHERE brand_id IS NOT NULL 
      ORDER BY id DESC LIMIT 1
    `);
    
    if ((testVideo as any).rows?.length > 0) {
      const video = (testVideo as any).rows[0];
      
      // Insérer une vidéo publiée de test sans brand_id
      const testInsert = await db.execute(sql`
        INSERT INTO published_videos 
        (video_id, user_id, title, description, platform, post_id, post_url, status) 
        VALUES 
        (${video.id}, ${video.user_id}, 'Test Trigger', 'Test de propagation', 'test', 'test123', 'http://example.com/test', 'Test')
        RETURNING id, video_id, brand_id
      `);
      
      console.log("✅ Résultat du test d'insertion:");
      console.table((testInsert as any).rows);
      
      // Supprimer la vidéo de test
      await db.execute(sql`DELETE FROM published_videos WHERE title = 'Test Trigger' AND status = 'Test'`);
      console.log("✅ Vidéo de test supprimée");
    } else {
      console.log("⚠️ Pas de vidéo avec brand_id disponible pour le test");
    }
  } catch (error) {
    console.error("❌ Erreur lors du test du trigger:", error);
  }
  
  // 4. Mettre à jour les vidéos existantes
  console.log("\n4️⃣ Mise à jour des vidéos existantes");
  try {
    const updateResult = await db.execute(sql`
      UPDATE published_videos pv
      SET brand_id = v.brand_id
      FROM videos v
      WHERE pv.video_id = v.id
        AND pv.brand_id IS NULL
        AND v.brand_id IS NOT NULL
        AND pv.video_id > 0
      RETURNING pv.id, pv.brand_id
    `);
    
    const updateCount = (updateResult as any).rowCount || ((updateResult as any).rows?.length ?? 0);
    console.log(`✅ Mise à jour de ${updateCount} vidéos publiées avec brand_id depuis videos.brand_id`);
  } catch (error) {
    console.error("❌ Erreur lors de la mise à jour des vidéos existantes:", error);
  }
  
  console.log("\n✅ Système de propagation du brand_id mis en place avec succès!");
}

main().catch((e) => { 
  console.error("❌ Erreur:", e); 
  process.exit(1); 
}); 