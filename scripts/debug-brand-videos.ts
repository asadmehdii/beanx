#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db.js';
import { sql } from 'drizzle-orm';

async function main() {
  console.log("🔍 Diagnostic des associations vidéos-marques");
  
  // 1. Vérifier les marques disponibles
  console.log("\n📊 MARQUES DISPONIBLES:");
  const brands = await db.execute(sql`
    SELECT id, name, logo_url, default_cpm, payout_per_million
    FROM brands
    ORDER BY id
  `);
  
  console.table((brands as any).rows || []);
  
  // 2. Vérifier les vidéos avec brand_id
  console.log("\n📊 VIDÉOS AVEC BRAND_ID:");
  const videos = await db.execute(sql`
    SELECT 
      v.id, 
      v.brand_id, 
      b.name as brand_name,
      v.user_id
    FROM videos v
    LEFT JOIN brands b ON v.brand_id = b.id
    WHERE v.brand_id IS NOT NULL
    ORDER BY v.id DESC
    LIMIT 20
  `);
  
  console.table((videos as any).rows || []);
  
  // 3. Vérifier les vidéos publiées avec brand_id
  console.log("\n📊 VIDÉOS PUBLIÉES AVEC BRAND_ID:");
  const publishedVideos = await db.execute(sql`
    SELECT 
      pv.id, 
      pv.video_id,
      pv.brand_id as pv_brand_id, 
      v.brand_id as v_brand_id,
      b.name as brand_name,
      pv.user_id,
      pv.title,
      pv.platform,
      pv.status
    FROM published_videos pv
    LEFT JOIN videos v ON pv.video_id = v.id
    LEFT JOIN brands b ON COALESCE(pv.brand_id, v.brand_id) = b.id
    ORDER BY pv.id DESC
    LIMIT 20
  `);
  
  console.table((publishedVideos as any).rows || []);
  
  // 4. Vérifier les incohérences entre videos.brand_id et published_videos.brand_id
  console.log("\n🚨 INCOHÉRENCES ENTRE VIDEOS.BRAND_ID ET PUBLISHED_VIDEOS.BRAND_ID:");
  const inconsistencies = await db.execute(sql`
    SELECT 
      pv.id as published_id, 
      pv.video_id,
      pv.brand_id as pv_brand_id, 
      v.brand_id as v_brand_id,
      b1.name as pv_brand_name,
      b2.name as v_brand_name,
      pv.title
    FROM published_videos pv
    JOIN videos v ON pv.video_id = v.id
    LEFT JOIN brands b1 ON pv.brand_id = b1.id
    LEFT JOIN brands b2 ON v.brand_id = b2.id
    WHERE 
      (pv.brand_id IS NULL AND v.brand_id IS NOT NULL)
      OR (pv.brand_id IS NOT NULL AND v.brand_id IS NULL)
      OR (pv.brand_id IS NOT NULL AND v.brand_id IS NOT NULL AND pv.brand_id != v.brand_id)
    ORDER BY pv.id DESC
  `);
  
  console.table((inconsistencies as any).rows || []);
  
  // 5. Compter les vidéos par marque
  console.log("\n📊 NOMBRE DE VIDÉOS PAR MARQUE:");
  const countByBrand = await db.execute(sql`
    SELECT 
      b.id as brand_id,
      b.name as brand_name,
      COUNT(DISTINCT v.id) as videos_count
    FROM brands b
    LEFT JOIN videos v ON v.brand_id = b.id
    GROUP BY b.id, b.name
    ORDER BY videos_count DESC
  `);
  
  console.table((countByBrand as any).rows || []);
  
  // 6. Vérifier les vidéos publiées pour Revolut (brand_id=16)
  console.log("\n📊 VIDÉOS PUBLIÉES POUR REVOLUT (BRAND_ID=16):");
  const revolutVideos = await db.execute(sql`
    SELECT 
      pv.id, 
      pv.title,
      pv.platform,
      pv.status,
      pv.views,
      pv.published_at,
      pv.brand_id as pv_brand_id,
      v.brand_id as v_brand_id,
      u.username as creator
    FROM published_videos pv
    LEFT JOIN videos v ON pv.video_id = v.id
    LEFT JOIN users u ON pv.user_id = u.id
    WHERE 
      pv.brand_id = 16 
      OR (pv.brand_id IS NULL AND v.brand_id = 16)
    ORDER BY pv.published_at DESC
  `);
  
  console.table((revolutVideos as any).rows || []);
}

main().catch((e) => { 
  console.error("❌ Erreur:", e); 
  process.exit(1); 
}); 