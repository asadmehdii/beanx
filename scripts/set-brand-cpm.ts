import dotenv from 'dotenv';
dotenv.config();

import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function setCpm(name: string, usdPerMillion: number) {
  const cpmThousandCents = Math.round(usdPerMillion * 100 / 1000);
  await db.execute(sql`update brands set cpm_thousand_cents=${cpmThousandCents} where lower(name)=lower(${name})`);
  const row = await db.execute(sql`select id,name,cpm_thousand_cents from brands where lower(name)=lower(${name})`);
  console.log('brand_updated', row.rows[0]);
}

async function main() {
  await setCpm('Revolut', 500);
  await setCpm('Stake', 400);
}

main().then(()=>process.exit(0)).catch((e)=>{console.error(e);process.exit(1)}); 