#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db.js';
import { sql } from 'drizzle-orm';

async function main() {
  console.log("🔧 Correction des brand_id invalides");
  
  try {
    // 1. Identifier les brand_id invalides dans videos
    console.log("\n1️⃣ Identification des brand_id invalides dans videos");
    
    const invalidVideos = await db.execute(sql`
      SELECT v.id, v.brand_id
      FROM videos v
      LEFT JOIN brands b ON v.brand_id = b.id
      WHERE v.brand_id IS NOT NULL
        AND b.id IS NULL
    `);
    
    const invalidVideosCount = (invalidVideos as any).rows?.length || 0;
    console.log(`Trouvé ${invalidVideosCount} vidéos avec des brand_id invalides`);
    
    if (invalidVideosCount > 0) {
      console.table((invalidVideos as any).rows);
      
      // 2. Trouver l'ID de L'Oréal pour le fallback
      const lorealResult = await db.execute(sql`
        SELECT id FROM brands WHERE LOWER(name) = 'loreal'
      `);
      
      if ((lorealResult as any).rows?.length > 0) {
        const lorealId = (lorealResult as any).rows[0].id;
        
        // 3. Corriger les brand_id invalides dans videos
        const updateVideosResult = await db.execute(sql`
          UPDATE videos
          SET brand_id = ${lorealId}
          WHERE id IN (
            SELECT v.id
            FROM videos v
            LEFT JOIN brands b ON v.brand_id = b.id
            WHERE v.brand_id IS NOT NULL
              AND b.id IS NULL
          )
          RETURNING id, brand_id
        `);
        
        const updatedVideos = (updateVideosResult as any).rowCount || 0;
        console.log(`✅ Correction de ${updatedVideos} vidéos avec brand_id=${lorealId} (L'Oréal)`);
      } else {
        console.error("❌ Marque L'Oréal non trouvée, impossible de faire le fallback");
        process.exit(1);
      }
    }
    
    // 4. Identifier les brand_id invalides dans published_videos
    console.log("\n2️⃣ Identification des brand_id invalides dans published_videos");
    
    const invalidPv = await db.execute(sql`
      SELECT pv.id, pv.brand_id
      FROM published_videos pv
      LEFT JOIN brands b ON pv.brand_id = b.id
      WHERE pv.brand_id IS NOT NULL
        AND b.id IS NULL
    `);
    
    const invalidPvCount = (invalidPv as any).rows?.length || 0;
    console.log(`Trouvé ${invalidPvCount} published_videos avec des brand_id invalides`);
    
    if (invalidPvCount > 0) {
      console.table((invalidPv as any).rows);
      
      // 5. Corriger les brand_id invalides dans published_videos
      const lorealId = (await db.execute(sql`SELECT id FROM brands WHERE LOWER(name) = 'loreal'`)).rows[0].id;
      
      const updatePvResult = await db.execute(sql`
        UPDATE published_videos
        SET brand_id = ${lorealId}
        WHERE id IN (
          SELECT pv.id
          FROM published_videos pv
          LEFT JOIN brands b ON pv.brand_id = b.id
          WHERE pv.brand_id IS NOT NULL
            AND b.id IS NULL
        )
        RETURNING id, brand_id
      `);
      
      const updatedPv = (updatePvResult as any).rowCount || 0;
      console.log(`✅ Correction de ${updatedPv} published_videos avec brand_id=${lorealId} (L'Oréal)`);
    }
    
    // 6. Vérification finale
    console.log("\n3️⃣ Vérification finale");
    
    const finalCheck = await db.execute(sql`
      SELECT 
        (SELECT COUNT(*) FROM videos v LEFT JOIN brands b ON v.brand_id = b.id WHERE v.brand_id IS NOT NULL AND b.id IS NULL) as invalid_videos,
        (SELECT COUNT(*) FROM published_videos pv LEFT JOIN brands b ON pv.brand_id = b.id WHERE pv.brand_id IS NOT NULL AND b.id IS NULL) as invalid_pv
    `);
    
    const finalInvalidVideos = parseInt((finalCheck as any).rows?.[0]?.invalid_videos || '0', 10);
    const finalInvalidPv = parseInt((finalCheck as any).rows?.[0]?.invalid_pv || '0', 10);
    
    if (finalInvalidVideos === 0 && finalInvalidPv === 0) {
      console.log("✅ Toutes les références brand_id sont maintenant valides!");
    } else {
      console.error(`❌ Il reste encore des références invalides: ${finalInvalidVideos} vidéos, ${finalInvalidPv} published_videos`);
      process.exit(1);
    }
    
  } catch (error) {
    console.error("❌ Erreur lors de la correction des brand_id:", error);
    process.exit(1);
  }
}

main().catch((e) => { 
  console.error("❌ Erreur:", e); 
  process.exit(1); 
}); 