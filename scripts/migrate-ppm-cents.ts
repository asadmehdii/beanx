import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function run() {
  console.log('🚀 Migrating brands.payout_per_million_cents and backfilling from default_cpm/payout_per_million');
  try {
    await db.execute(sql`
      ALTER TABLE brands
      ADD COLUMN IF NOT EXISTS payout_per_million_cents INTEGER;
    `);

    // Backfill: prefer existing payout_per_million if present; else from default_cpm; else FALLBACK_CPM
    await db.execute(sql`
      UPDATE brands
      SET payout_per_million_cents = COALESCE(
        payout_per_million_cents,
        NULLIF(payout_per_million, 0),
        NULLIF(default_cpm, 0),
        ${parseInt(process.env.FALLBACK_CPM || '100000', 10)}
      );
    `);

    await db.execute(sql`
      ALTER TABLE brands
      ALTER COLUMN payout_per_million_cents SET NOT NULL,
      ALTER COLUMN payout_per_million_cents SET DEFAULT 100000;
    `);

    console.log('✅ Migration complete');
  } catch (e) {
    console.error('❌ Migration failed', e);
    process.exit(1);
  }
}

run(); 