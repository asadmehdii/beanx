#!/usr/bin/env tsx
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();
import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function main() {
  const filePath = path.resolve('migrations/0017_sponsor_portal.sql');
  const contents = fs.readFileSync(filePath, 'utf8');
  const parts = contents
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));
  for (const stmt of parts) {
    await db.execute(sql.raw(stmt));
  }
  console.log('✅ Sponsor portal migration applied');
}

main().catch((e) => { console.error(e); process.exit(1); }); 