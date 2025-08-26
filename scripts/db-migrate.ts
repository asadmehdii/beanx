#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function tryExec(stmt: string) {
  try {
    await db.execute(sql.raw(stmt));
    console.log('✓', stmt.split('\n')[0].slice(0, 80));
  } catch (e: any) {
    const msg = String(e?.message || e);
    if (/already exists|duplicate|syntax error at or near "IF NOT EXISTS"/i.test(msg)) {
      console.log('• skipped:', stmt.split('\n')[0].slice(0, 80));
      return;
    }
    console.error('✗ failed:', stmt, '\n→', msg);
    throw e;
  }
}

async function main() {
  // 1) brand_portal_codes table + index
  await tryExec(`CREATE TABLE IF NOT EXISTS brand_portal_codes (
    id SERIAL PRIMARY KEY,
    brand_id INTEGER NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    last_used_at TIMESTAMPTZ
  )`);
  await tryExec(`CREATE INDEX IF NOT EXISTS brand_portal_codes_brand_idx ON brand_portal_codes(brand_id)`);
  await tryExec(`ALTER TABLE brand_portal_codes ADD COLUMN IF NOT EXISTS status BOOLEAN DEFAULT TRUE`);
  await tryExec(`ALTER TABLE brand_portal_codes ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NULL`);

  // 2) brands.default_cpm numeric
  await tryExec(`ALTER TABLE brands ADD COLUMN IF NOT EXISTS default_cpm NUMERIC(12,2) NULL`);
  await tryExec(`ALTER TABLE brands ALTER COLUMN default_cpm TYPE NUMERIC(12,2) USING default_cpm::numeric`);

  // 3) published_videos.brand_id + FK
  await tryExec(`ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS brand_id INTEGER NULL`);
  // FK (idempotent-ish): attempt create, ignore duplicate
  await tryExec(`ALTER TABLE published_videos ADD CONSTRAINT published_videos_brand_fk FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL`);

  // 4) backfill from videos.brand_id
  await tryExec(`UPDATE published_videos pv
    SET brand_id = v.brand_id
    FROM videos v
    WHERE pv.video_id = v.id
      AND pv.brand_id IS NULL
      AND v.brand_id IS NOT NULL`);

  // 5) helpful index
  await tryExec(`CREATE INDEX IF NOT EXISTS published_videos_brand_status_idx ON published_videos(brand_id, status)`);

  console.log('✅ Migration complete');
}

main().catch((e) => { console.error(e); process.exit(1); }); 