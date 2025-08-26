#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function main() {
  const res = await db.execute(sql`
    UPDATE published_videos pv
    SET brand_id = v.brand_id
    FROM videos v
    WHERE pv.video_id = v.id
      AND pv.brand_id IS NULL
      AND v.brand_id IS NOT NULL
    RETURNING pv.id
  `);
  const count = (res as any).rowCount || ((res as any).rows?.length ?? 0);
  console.log(`✅ Backfilled brand_id on ${count} published_videos rows`);
}

main().catch((e) => { console.error(e); process.exit(1); }); 