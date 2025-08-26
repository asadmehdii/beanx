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
  const username = process.argv[2] || 'scapty78';
  const userRes = await db.execute(sql`select id from users where username=${username}`);
  if (!userRes.rows.length) throw new Error(`User ${username} not found`);
  const userId = (userRes.rows[0] as any).id as number;

  const brands = await db.execute(sql`select id,name,payout_per_million_cents,default_cpm from brands order by id asc`);
  // Prefer these brand names if present, otherwise pick the first three brands
  const prefer = ['revolut','coca','stake'];
  const picked: any[] = [];
  for (const key of prefer) {
    const found = (brands.rows as any[]).find((b: any) => String(b.name||'').toLowerCase().includes(key));
    if (found) picked.push(found);
  }
  for (const b of (brands.rows as any[])) {
    if (picked.length >= 3) break;
    if (!picked.find(p => p.id === (b as any).id)) picked.push(b);
  }
  const [b1, b2, b3] = picked.slice(0,3);
  if (!b1 || !b2 || !b3) throw new Error('Not enough brands to seed');

  const viewsList = [12345, 67890, 234567];
  const vids = [
    { brand: b1, title: `Seed ${b1.name} ${viewsList[0]}`, views: viewsList[0], postId: `${username}-${(b1 as any).id}-${viewsList[0]}`, platform: 'tiktok' },
    { brand: b2, title: `Seed ${b2.name} ${viewsList[1]}`, views: viewsList[1], postId: `${username}-${(b2 as any).id}-${viewsList[1]}`, platform: 'youtube' },
    { brand: b3, title: `Seed ${b3.name} ${viewsList[2]}`, views: viewsList[2], postId: `${username}-${(b3 as any).id}-${viewsList[2]}`, platform: 'tiktok' },
  ];

  for (const v of vids) {
    const url = 'https://example.com/'+v.postId;
    const filename = v.postId + '.mp4';
    const videoId = await getOrCreateVideo(userId, url, filename, (v.brand as any).id);
    await upsertPublishedVideo({ videoId, userId, title: v.title, desc: 'seeded test', platform: v.platform, postId: v.postId, postUrl: url, views: v.views, brandId: (v.brand as any).id });
  }

  const pv = await db.execute(sql`
    select pv.id,pv.title,pv.views,pv.brand_id,b.name,b.payout_per_million_cents,b.default_cpm
    from published_videos pv left join brands b on b.id=pv.brand_id
    where pv.user_id=${userId} and pv.post_id like ${username+'-%'} order by pv.id desc`);

  let totalViews = 0; let totalCents = 0;
  for (const r of (pv.rows as any[])) {
    const views = Number(r.views||0);
    const ppm = r.payout_per_million_cents ?? null;
    const ppmCents = (ppm !== null && ppm !== undefined) ? Number(ppm) : Math.round(Number(r.default_cpm || 0) * 100 * 1000);
    totalViews += views; totalCents += Math.floor((views * ppmCents) / 1_000_000);
  }
  console.log('Seeded videos for', username, pv.rows);
  console.log({ totalViews, totalEarningsCents: totalCents, totalEarningsUsd: (totalCents/100).toFixed(2) });
}

main().then(()=>process.exit(0)).catch((e)=>{console.error(e);process.exit(1)}); 