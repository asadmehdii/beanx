import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function run() {
	console.log('🔧 Starting backfill: published_videos.earnings_cents from views and payout_per_million_cents');
	const BATCH = parseInt(process.env.BACKFILL_BATCH || '500', 10);
	let total = 0;
	try {
		// Process in batches by ID to avoid long transactions
		let lastId = 0;
		while (true) {
			const rows = await db.execute(sql`
				SELECT pv.id, pv.views, pv.brand_id, b.payout_per_million_cents
				FROM published_videos pv
				LEFT JOIN brands b ON b.id = pv.brand_id
				WHERE pv.id > ${lastId}
				ORDER BY pv.id
				LIMIT ${BATCH}
			`);
			if (!rows.rows || rows.rows.length === 0) break;
			for (const r of rows.rows as any[]) {
				const views = Number(r.views || 0);
				const ppmCents = Number(r.payout_per_million_cents || parseInt(process.env.FALLBACK_CPM || '100000', 10));
				const earningsCents = Math.round((views * ppmCents) / 1_000_000);
				await db.execute(sql`
					UPDATE published_videos
					SET earnings_cents = ${earningsCents},
					    earnings = ${earningsCents}::decimal / 100.0
					WHERE id = ${r.id}
				`);
				lastId = r.id;
				total++;
			}
			console.log(`✅ Backfill progress: ${total} rows updated (lastId=${lastId})`);
		}
		console.log(`🎉 Backfill complete. Total rows updated: ${total}`);
	} catch (e) {
		console.error('❌ Backfill failed', e);
		process.exit(1);
	}
}

run(); 