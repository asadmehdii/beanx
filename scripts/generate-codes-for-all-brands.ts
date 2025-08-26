#!/usr/bin/env tsx
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';

function genCode(n=12) {
  const abc='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s='';
  for (let i=0;i<n;i++) s+=abc[Math.floor(Math.random()*abc.length)];
  return s;
}

async function main() {
  const brands = await db.execute(sql`SELECT id, name FROM brands`);
  for (const b of ((brands as any).rows || [])) {
    const brandId = b.id as number;
    const existing = await db.execute(sql`SELECT id FROM brand_portal_codes WHERE brand_id = ${brandId} LIMIT 1`);
    if ((existing as any).rows?.length) continue;
    const code = genCode();
    const hash = await bcrypt.hash(code, 10);
    await db.execute(sql`INSERT INTO brand_portal_codes (brand_id, code_hash) VALUES (${brandId}, ${hash})`);
    console.log(`Brand ${brandId} (${b.name}) → ${code}`);
  }
  console.log('✅ Code generation complete');
}

main().catch((e)=>{ console.error(e); process.exit(1); }); 