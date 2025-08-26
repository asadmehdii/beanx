import dotenv from 'dotenv';
dotenv.config();

import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function getOrCreateVideo(userId: number, url: string, filename: string, brandId: number) {
  const existing = await db.execute(sql`select id from videos where user_id=${userId} and url=${url} limit 1`);
  if (existing.rows.length) return (existing.rows[0] as any).id as number;
  const ins = await db.execute(sql`
    insert into videos (user_id, filename, url, brand_id, created_at)
    values (${userId}, ${filename}, ${url}, ${brandId}, now())
    returning id`);
  return (ins.rows[0] as any).id as number;
}

async function upsertPublishedVideo(args: { videoId: number; userId: number; title: string; desc: string; platform: string; postId: string; postUrl: string; views: number; brandId: number; }) {
  const { videoId, userId, title, desc, platform, postId, postUrl, views, brandId } = args;
  const existing = await db.execute(sql`select id from published_videos where user_id=${userId} and post_id=${postId} limit 1`);
  if (existing.rows.length) {
    const id = (existing.rows[0] as any).id as number;
    await db.execute(sql`
      update published_videos
      set views=${views}, brand_id=${brandId}, title=${title}, description=${desc}, platform=${platform}, post_url=${postUrl}, status='Active', published_at=now(), video_id=${videoId}
      where id=${id}`);
    return id;
  }
  const ins = await db.execute(sql`
    insert into published_videos (video_id, user_id, title, description, platform, post_id, post_url, views, earnings, status, published_at, brand_id)
    values (${videoId}, ${userId}, ${title}, ${desc}, ${platform}, ${postId}, ${postUrl}, ${views}, 0, 'Active', now(), ${brandId})
    returning id`);
  return (ins.rows[0] as any).id as number;
}

async function main() {
  const username = 'testcashout';
  const userRes = await db.execute(sql`select id from users where username=${username}`);
  if (!userRes.rows.length) throw new Error('User testcashout not found');
  const userId = (userRes.rows[0] as any).id as number;

  const brandRows = await db.execute(sql`select id,name,payout_per_million_cents,default_cpm from brands`);
  let revolut: any|undefined, coke: any|undefined, stake: any|undefined;
  for (const b of (brandRows.rows as any[])) {
    const n = String(b.name||'').toLowerCase();
    if (n.includes('revolut')) revolut = b;
    if (n.includes('coca') || n.includes('cola')) coke = b;
    if (n.includes('stake')) stake = b;
  }
  if (!revolut || !coke || !stake) throw new Error(`Missing brand ids: {revolut:${revolut?.id}, coke:${coke?.id}, stake:${stake?.id}}`);

  const vids = [
    { brand: revolut, title: 'Test Revolut 55k', views: 55000, postId: 'rev-55k', platform: 'youtube' },
    { brand: coke, title: 'Test Coca 35k', views: 35000, postId: 'coke-35k', platform: 'youtube' },
    { brand: stake, title: 'Test Stake 300k', views: 300000, postId: 'stake-300k', platform: 'youtube' },
  ];

  for (const v of vids) {
    const url = 'https://youtube.com/watch?v=' + v.postId;
    const filename = v.postId + '.mp4';
    const videoId = await getOrCreateVideo(userId, url, filename, v.brand.id);
    await upsertPublishedVideo({ videoId, userId, title: v.title, desc: 'seeded test', platform: v.platform, postId: v.postId, postUrl: url, views: v.views, brandId: v.brand.id });
  }

  const pv = await db.execute(sql`
    select pv.id,pv.title,pv.views,pv.brand_id,b.name,b.payout_per_million_cents,b.default_cpm
    from published_videos pv left join brands b on b.id=pv.brand_id
    where pv.user_id=${userId} and pv.post_id in ('rev-55k','coke-35k','stake-300k') order by pv.id asc`);

  // Audit: compute canonical cents using payout_per_million_cents (fallback to default_cpm converted)
  console.log('— CPM (payout_per_million_cents) by brand —');
  const brandCpmMap: Record<number, number> = {};
  for (const r of (pv.rows as any[])) {
    const ppm = r.payout_per_million_cents ?? null;
    const ppmCents = (ppm !== null && ppm !== undefined) ? Number(ppm) : Math.round(Number(r.default_cpm || 0) * 100 * 1000);
    brandCpmMap[r.brand_id] = ppmCents;
    console.log(`${r.name}: ${ppmCents} cents per 1,000,000 views`);
  }

  let totalViews = 0; let totalEarningsCents = 0;
  const perVideo: any[] = [];
  for (const r of (pv.rows as any[])) {
    const views = Number(r.views||0);
    const ppmCents = brandCpmMap[r.brand_id] ?? 0;
    const earningsCents = Math.floor((views * ppmCents) / 1_000_000);
    totalViews += views;
    totalEarningsCents += earningsCents;
    perVideo.push({ brand: r.name, total_views: views, ppm_cents: ppmCents, earnings_cents: earningsCents, earnings_usd: (earningsCents/100).toFixed(2) });
  }
  const availableBalanceCents = totalEarningsCents; // no holds/paid in seed

  console.log('— Per video —');
  for (const row of perVideo) console.log(row);
  console.log('— Totals —');
  console.log({ TotalViews: totalViews, TotalEarningsCents: totalEarningsCents, TotalEarningsUSD: (totalEarningsCents/100).toFixed(2), AvailableBalanceCents: availableBalanceCents, AvailableBalanceUSD: (availableBalanceCents/100).toFixed(2) });
}

main().then(()=>process.exit(0)).catch((e)=>{console.error(e);process.exit(1)}); 