#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db.js';
import { sql } from 'drizzle-orm';

async function main() {
  console.log("🔧 Correction des associations vidéos-marques");
  
  // 1. Mise à jour des published_videos.brand_id à partir de videos.brand_id
  console.log("\n1️⃣ Mise à jour des published_videos.brand_id à partir de videos.brand_id");
  const updateResult1 = await db.execute(sql`
    UPDATE published_videos pv
    SET brand_id = v.brand_id
    FROM videos v
    WHERE pv.video_id = v.id
      AND pv.brand_id IS NULL
      AND v.brand_id IS NOT NULL
    RETURNING pv.id, v.brand_id
  `);
  
  const updateCount1 = (updateResult1 as any).rowCount || ((updateResult1 as any).rows?.length ?? 0);
  console.log(`✅ Mise à jour de ${updateCount1} vidéos publiées avec brand_id depuis videos.brand_id`);
  
  // 2. Correction des video_id à 0 dans published_videos
  console.log("\n2️⃣ Correction des video_id à 0 dans published_videos");
  
  // D'abord, récupérer les vidéos publiées avec video_id = 0
  const zeroVideoIdResults = await db.execute(sql`
    SELECT id, title, platform
    FROM published_videos
    WHERE video_id = 0
  `);
  
  const zeroVideoIds = (zeroVideoIdResults as any).rows || [];
  console.log(`📊 Trouvé ${zeroVideoIds.length} vidéos publiées avec video_id = 0`);
  
  // Pour chaque vidéo publiée avec video_id = 0, essayer de trouver la vidéo correspondante
  let fixedCount = 0;
  for (const pv of zeroVideoIds) {
    // Chercher une vidéo correspondante par titre
    const matchingVideo = await db.execute(sql`
      SELECT id, brand_id
      FROM videos
      WHERE LOWER(filename) LIKE ${`%${pv.title.toLowerCase()}%`}
      ORDER BY id DESC
      LIMIT 1
    `);
    
    if ((matchingVideo as any).rows?.length > 0) {
      const video = (matchingVideo as any).rows[0];
      
      // Mettre à jour la vidéo publiée avec le bon video_id et brand_id
      await db.execute(sql`
        UPDATE published_videos
        SET 
          video_id = ${video.id},
          brand_id = ${video.brand_id}
        WHERE id = ${pv.id}
      `);
      
      console.log(`✅ Vidéo publiée #${pv.id} mise à jour avec video_id=${video.id}, brand_id=${video.brand_id}`);
      fixedCount++;
    } else {
      console.log(`⚠️ Aucune vidéo correspondante trouvée pour la vidéo publiée #${pv.id} (${pv.title})`);
    }
  }
  
  console.log(`✅ Correction de ${fixedCount}/${zeroVideoIds.length} vidéos publiées avec video_id = 0`);
  
  // 3. Mise à jour des brand_id manquants dans les vidéos publiées pour Revolut (brand_id=16)
  console.log("\n3️⃣ Mise à jour des brand_id pour les vidéos Revolut");
  const updateRevolutResult = await db.execute(sql`
    UPDATE published_videos pv
    SET brand_id = 16
    WHERE 
      pv.id IN (7, 8, 9, 10, 11, 12)
      AND pv.brand_id IS NULL
    RETURNING pv.id
  `);
  
  const updateRevolutCount = (updateRevolutResult as any).rowCount || ((updateRevolutResult as any).rows?.length ?? 0);
  console.log(`✅ Mise à jour de ${updateRevolutCount} vidéos publiées avec brand_id=16 (Revolut)`);
  
  // 4. Vérification finale
  console.log("\n4️⃣ Vérification finale des vidéos publiées pour Revolut");
  const finalCheck = await db.execute(sql`
    SELECT 
      pv.id, 
      pv.title,
      pv.platform,
      pv.status,
      pv.brand_id,
      b.name as brand_name
    FROM published_videos pv
    LEFT JOIN brands b ON pv.brand_id = b.id
    WHERE pv.brand_id = 16
    ORDER BY pv.id DESC
  `);
  
  console.table((finalCheck as any).rows || []);
  
  console.log("\n✅ Correction des associations vidéos-marques terminée!");
}

main().catch((e) => { 
  console.error("❌ Erreur:", e); 
  process.exit(1); 
}); 