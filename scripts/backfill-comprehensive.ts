#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db.js';
import { sql } from 'drizzle-orm';

async function main() {
  console.log("🔧 Backfill complet des brand_id dans videos et published_videos");
  
  // 1. Afficher l'état initial
  console.log("\n1️⃣ État initial des tables");
  
  // Compter les vidéos sans brand_id
  const initialVideosCount = await db.execute(sql`
    SELECT COUNT(*) as count FROM videos WHERE brand_id IS NULL
  `);
  const initialVideosWithoutBrand = parseInt((initialVideosCount as any).rows?.[0]?.count || '0', 10);
  
  // Compter les published_videos sans brand_id
  const initialPvCount = await db.execute(sql`
    SELECT COUNT(*) as count FROM published_videos WHERE brand_id IS NULL
  `);
  const initialPvWithoutBrand = parseInt((initialPvCount as any).rows?.[0]?.count || '0', 10);
  
  console.log(`Videos sans brand_id: ${initialVideosWithoutBrand}`);
  console.log(`Published videos sans brand_id: ${initialPvWithoutBrand}`);
  
  // 2. Backfill des videos.brand_id pour les vidéos restantes (fallback à L'Oréal)
  console.log("\n2️⃣ Backfill des videos.brand_id restants (fallback à L'Oréal)");
  
  // Trouver l'ID de L'Oréal
  const lorealResult = await db.execute(sql`
    SELECT id FROM brands WHERE LOWER(name) = 'loreal'
  `);
  
  if ((lorealResult as any).rows?.length > 0) {
    const lorealId = (lorealResult as any).rows[0].id;
    
    // Mettre à jour les vidéos restantes sans brand_id
    const updateRemainingResult = await db.execute(sql`
      UPDATE videos
      SET brand_id = ${lorealId}
      WHERE brand_id IS NULL
      RETURNING id
    `);
    
    const updatedRemaining = (updateRemainingResult as any).rowCount || 0;
    console.log(`✅ Mise à jour de ${updatedRemaining} vidéos restantes avec brand_id=${lorealId} (L'Oréal)`);
  } else {
    console.log("⚠️ Marque L'Oréal non trouvée, impossible de faire le fallback");
  }
  
  // 3. Backfill des published_videos.brand_id depuis videos.brand_id
  console.log("\n3️⃣ Backfill des published_videos.brand_id depuis videos.brand_id");
  
  const updatePvResult = await db.execute(sql`
    UPDATE published_videos pv
    SET brand_id = v.brand_id
    FROM videos v
    WHERE pv.video_id = v.id
      AND pv.brand_id IS NULL
      AND v.brand_id IS NOT NULL
    RETURNING pv.id, pv.brand_id
  `);
  
  const updatedPv = (updatePvResult as any).rowCount || 0;
  console.log(`✅ Mise à jour de ${updatedPv} published_videos avec brand_id depuis videos`);
  
  // 4. Backfill des published_videos.brand_id restants (fallback à L'Oréal)
  console.log("\n4️⃣ Backfill des published_videos.brand_id restants (fallback à L'Oréal)");
  
  if ((lorealResult as any).rows?.length > 0) {
    const lorealId = (lorealResult as any).rows[0].id;
    
    // Mettre à jour les published_videos restantes sans brand_id
    const updateRemainingPvResult = await db.execute(sql`
      UPDATE published_videos
      SET brand_id = ${lorealId}
      WHERE brand_id IS NULL
      RETURNING id
    `);
    
    const updatedRemainingPv = (updateRemainingPvResult as any).rowCount || 0;
    console.log(`✅ Mise à jour de ${updatedRemainingPv} published_videos restantes avec brand_id=${lorealId} (L'Oréal)`);
  }
  
  // 5. Vérification finale
  console.log("\n5️⃣ Vérification finale");
  
  // Compter les vidéos sans brand_id après backfill
  const finalVideosCount = await db.execute(sql`
    SELECT COUNT(*) as count FROM videos WHERE brand_id IS NULL
  `);
  const finalVideosWithoutBrand = parseInt((finalVideosCount as any).rows?.[0]?.count || '0', 10);
  
  // Compter les published_videos sans brand_id après backfill
  const finalPvCount = await db.execute(sql`
    SELECT COUNT(*) as count FROM published_videos WHERE brand_id IS NULL
  `);
  const finalPvWithoutBrand = parseInt((finalPvCount as any).rows?.[0]?.count || '0', 10);
  
  console.log(`Videos sans brand_id après backfill: ${finalVideosWithoutBrand} (initial: ${initialVideosWithoutBrand})`);
  console.log(`Published videos sans brand_id après backfill: ${finalPvWithoutBrand} (initial: ${initialPvWithoutBrand})`);
  
  // 6. Statistiques par marque
  console.log("\n6️⃣ Statistiques par marque");
  
  const brandStats = await db.execute(sql`
    SELECT 
      b.id as brand_id,
      b.name as brand_name,
      COUNT(DISTINCT v.id) as videos_count,
      COUNT(DISTINCT pv.id) as published_videos_count
    FROM brands b
    LEFT JOIN videos v ON v.brand_id = b.id
    LEFT JOIN published_videos pv ON pv.brand_id = b.id
    GROUP BY b.id, b.name
    ORDER BY videos_count DESC
  `);
  
  console.table((brandStats as any).rows || []);
  
  console.log("\n✅ Backfill terminé avec succès!");
}

main().catch((e) => { 
  console.error("❌ Erreur:", e); 
  process.exit(1); 
}); 