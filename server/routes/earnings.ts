import express from 'express';
import { db } from '../db.js';
import { isAuthenticated } from '../auth.js';
import { publishedVideos, videos, brands, users, paymentRequests } from '../../shared/schema.js';
import { eq, and, or, desc, sql } from 'drizzle-orm';
import { getYouTubeRedirectUri } from '../routes.js';

const router = express.Router();

router.use(isAuthenticated);

function centsPerMillionFromBrandRow(b: any): number {
  const ppmDirect = b.payout_per_million_cents ?? b.payoutPerMillionCents;
  if (ppmDirect !== null && ppmDirect !== undefined && !isNaN(Number(ppmDirect))) {
    return Math.round(Number(ppmDirect));
  }
  const defaultCpm = b.default_cpm ?? b.defaultCpm; // dollars per 1000 views
  if (defaultCpm !== null && defaultCpm !== undefined && !isNaN(Number(defaultCpm))) {
    return Math.round(Number(defaultCpm) * 100 * 1000);
  }
  return 0;
}

function safeParse(s: string) {
  try { return JSON.parse(s); } catch { return null; }
}

async function getHeldViewsByVideo(userId: number): Promise<Record<number, number>> {
  const rows = await db.execute(sql`
    SELECT request_details
    FROM payment_requests
    WHERE user_id = ${userId} AND status IN ('pending','under_review')
  `);
  const held: Record<number, number> = {};
  for (const r of (rows as any).rows || []) {
    const details = typeof r.request_details === 'string' ? safeParse(r.request_details) : r.request_details;
    const videos = details?.videos || [];
    for (const v of videos) {
      const id = Number(v.publishedVideoId || v.videoId || v.id);
      const used = Number(v.views_eligible_used || v.viewsEligible || v.views_used || 0);
      if (!id || used <= 0) continue;
      held[id] = (held[id] || 0) + used;
    }
  }
  return held;
}

router.get('/summary', async (req, res) => {
  try {
    const userId = req.session.user!.id;
    const heldByVideo = await getHeldViewsByVideo(userId);

    const result = await db.execute(sql`
      SELECT 
        pv.id,
        pv.views AS total_views,
        COALESCE(pv.views_already_paid, 0) AS views_already_paid,
        pv.brand_id AS brand_id,
        b.payout_per_million_cents,
        b.default_cpm
      FROM published_videos pv
      LEFT JOIN brands b ON b.id = pv.brand_id
      WHERE pv.user_id = ${userId}
        AND LOWER(pv.status) IN ('active','approved')
    `);

    let totalViews = 0;
    let totalEarningsCents = 0;
    let availableBalanceCents = 0;
    let activeVideos = 0;

    for (const row of (result as any).rows || []) {
      const videoId = Number(row.id);
      const total = Number(row.total_views) || 0;
      const paid = Number(row.views_already_paid) || 0;
      const held = Number(heldByVideo[videoId] || 0);
      const eligibleUnpaid = Math.max(0, total - paid - held);

      const ppmCents = centsPerMillionFromBrandRow(row);
      const lifetimeCents = Math.floor((total * ppmCents) / 1_000_000);
      const availableCents = Math.floor((eligibleUnpaid * ppmCents) / 1_000_000);

      totalViews += total;
      totalEarningsCents += lifetimeCents;
      availableBalanceCents += availableCents;
      activeVideos += 1;
    }

    res.setHeader('X-Earnings-Calc-Version', 'v2-canonical-cpm-held');
    return res.json({ totalViews, totalEarningsCents, availableBalanceCents, activeVideos });
  } catch (err) {
    console.error('[earnings] summary error', err);
    res.status(500).json({ error: 'Failed to compute earnings summary' });
  }
});

router.get('/list', async (req, res) => {
  try {
    const userId = req.session.user!.id;
    const heldByVideo = await getHeldViewsByVideo(userId);

    const result = await db.execute(sql`
      SELECT 
        pv.id,
        pv.title,
        pv.platform,
        pv.post_id,
        COALESCE(v.external_url, v.processed_url, pv.post_url) AS video_url,
        pv.brand_id,
        b.name as brand_name,
        COALESCE(pv.posted_at, pv.published_at) as published_at,
        pv.views as total_views,
        COALESCE(pv.views_already_paid, 0) as views_already_paid,
        COALESCE(pv.status, 'Active') as status,
        b.payout_per_million_cents,
        b.default_cpm
      FROM published_videos pv
      LEFT JOIN videos v ON v.id = pv.video_id
      LEFT JOIN brands b ON b.id = pv.brand_id
      WHERE pv.user_id = ${userId}
        AND LOWER(pv.status) IN ('active','approved','rejected')
      ORDER BY COALESCE(pv.posted_at, pv.published_at) DESC
    `);

    const items = [] as any[];
    for (const row of (result as any).rows || []) {
      const videoId = Number(row.id);
      const total = Number(row.total_views) || 0;
      const paid = Number(row.views_already_paid) || 0;
      const held = Number(heldByVideo[videoId] || 0);
      const status = String(row.status || 'Active');
      const eligibleUnpaid = status.toLowerCase() === 'rejected' ? 0 : Math.max(0, total - paid - held);
      const ppmCents = centsPerMillionFromBrandRow(row);
      const earningsCents = Math.floor((eligibleUnpaid * ppmCents) / 1_000_000);

      items.push({
        videoId,
        platform: row.platform || 'unknown',
        brandName: row.brand_name || 'Unknown',
        publishedAt: row.published_at,
        totalViews: total,
        viewsAlreadyPaid: paid,
        viewsUnpaid: eligibleUnpaid,
        earningsCents,
        status,
        videoUrl: row.video_url || ''
      });
    }

    res.setHeader('X-Earnings-Calc-Version', 'v2-canonical-cpm-held');
    return res.json(items);
  } catch (err) {
    console.error('[earnings] list error', err);
    res.status(500).json({ error: 'Failed to fetch earnings list' });
  }
});

export default router; 