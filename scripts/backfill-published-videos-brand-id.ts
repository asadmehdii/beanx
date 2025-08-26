#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db.js';
import { sql } from 'drizzle-orm';

async function backfillPublishedVideos() {
  console.log("🔄 Début du backfill des brand_id dans published_videos");
  
  try {
    // 1. Compter les lignes avec brand_id NULL
    const nullCountResult = await db.execute(sql`
      SELECT COUNT(*) as count 
      FROM published_videos 
      WHERE brand_id IS NULL
    `);
    
    const nullCount = parseInt(nullCountResult.rows[0]?.count || '0', 10);
    console.log(`📊 Nombre de vidéos publiées avec brand_id NULL: ${nullCount}`);
    
    if (nullCount === 0) {
      console.log("✅ Aucune vidéo publiée avec brand_id NULL. Rien à faire.");
      return;
    }
    
    // 2. Mettre à jour les lignes où video_id est défini
    const updateFromVideoResult = await db.execute(sql`
      UPDATE published_videos pv
      SET brand_id = v.brand_id
      FROM videos v
      WHERE pv.video_id = v.id
        AND pv.brand_id IS NULL
        AND v.brand_id IS NOT NULL
      RETURNING pv.id, pv.video_id, pv.brand_id
    `);
    
    const updatedFromVideo = updateFromVideoResult.rowCount || 0;
    console.log(`✅ Mise à jour de ${updatedFromVideo} vidéos publiées avec brand_id depuis videos.brand_id`);
    
    // 3. Vérifier s'il reste des lignes NULL
    const remainingNullResult = await db.execute(sql`
      SELECT COUNT(*) as count 
      FROM published_videos 
      WHERE brand_id IS NULL
    `);
    
    const remainingNull = parseInt(remainingNullResult.rows[0]?.count || '0', 10);
    
    if (remainingNull > 0) {
      console.log(`⚠️ Il reste ${remainingNull} vidéos publiées avec brand_id NULL.`);
      
      // 4. Utiliser un brand_id par défaut pour les lignes restantes
      const defaultBrand = await db.execute(sql`
        SELECT id, name FROM brands WHERE name = 'BeanX' OR name = 'Default' LIMIT 1
      `);
      
      if (defaultBrand.rows.length > 0) {
        const defaultBrandId = defaultBrand.rows[0].id;
        const defaultBrandName = defaultBrand.rows[0].name;
        
        console.log(`ℹ️ Utilisation de la marque par défaut "${defaultBrandName}" (ID: ${defaultBrandId}) pour les vidéos restantes`);
        
        const updateDefaultResult = await db.execute(sql`
          UPDATE published_videos
          SET brand_id = ${defaultBrandId}
          WHERE brand_id IS NULL
          RETURNING id
        `);
        
        const updatedDefault = updateDefaultResult.rowCount || 0;
        console.log(`✅ Mise à jour de ${updatedDefault} vidéos publiées avec la marque par défaut`);
      } else {
        // 5. Créer une marque par défaut si nécessaire
        console.log("ℹ️ Création d'une marque par défaut 'BeanX'");
        
        const newDefaultBrand = await db.execute(sql`
          INSERT INTO brands (name, logo_url, active)
          VALUES ('BeanX', '/beanx-logo.png', true)
          RETURNING id
        `);
        
        const defaultBrandId = newDefaultBrand.rows[0].id;
        
        const updateDefaultResult = await db.execute(sql`
          UPDATE published_videos
          SET brand_id = ${defaultBrandId}
          WHERE brand_id IS NULL
          RETURNING id
        `);
        
        const updatedDefault = updateDefaultResult.rowCount || 0;
        console.log(`✅ Mise à jour de ${updatedDefault} vidéos publiées avec la nouvelle marque par défaut (ID: ${defaultBrandId})`);
      }
    }
    
    // 6. Vérification finale
    const finalCheckResult = await db.execute(sql`
      SELECT COUNT(*) as count 
      FROM published_videos 
      WHERE brand_id IS NULL
    `);
    
    const finalNullCount = parseInt(finalCheckResult.rows[0]?.count || '0', 10);
    
    if (finalNullCount === 0) {
      console.log("🎉 Backfill terminé avec succès! Plus aucune vidéo publiée avec brand_id NULL.");
    } else {
      console.error(`❌ Échec du backfill. Il reste encore ${finalNullCount} vidéos publiées avec brand_id NULL.`);
      process.exit(1);
    }
    
  } catch (error) {
    console.error("❌ Erreur lors du backfill:", error);
    process.exit(1);
  }
}

backfillPublishedVideos()
  .then(() => {
    console.log("✅ Script terminé");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Erreur non gérée:", error);
    process.exit(1);
  }); 