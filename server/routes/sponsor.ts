import express from 'express';
import { db } from '../db.js';
import { requireSponsorAuth, authenticateSponsor } from '../sponsor-auth.js';
import { brands, videos, publishedVideos, users, brandPortalCodes } from '../../shared/schema.js';
import { eq, and, count, sum, desc, sql, gte, lte, or, isNull } from 'drizzle-orm';
import { z } from 'zod';

// Fonction locale slugify au lieu d'importer depuis '../utils'
function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

const router = express.Router();

// POST /api/sponsor/auth/login - Authenticate sponsor with access code
router.post('/auth/login', async (req, res) => {
  try {
    const { code } = req.body;
    
    if (!code) {
      return res.status(400).json({ error: 'Access code is required' });
    }
    
    // Authenticate with the provided code
    const authResult = await authenticateSponsor(code);
    
    if (!authResult.success) {
      console.log(`❌ Failed sponsor login attempt with code: ${code.substring(0, 4)}***`);
      return res.status(401).json({ error: authResult.message || 'Authentication failed' });
    }
    
    // Vérifier si le sponsor est actif
    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, authResult.brandId!)
    });
    
    if (!brand) {
      console.log(`❌ Sponsor login attempt with valid code but brand not found: brandId=${authResult.brandId}`);
      return res.status(404).json({ error: 'Brand not found' });
    }
    
    // Vérifier si le sponsor est archivé
    if (brand.active === false) {
      console.log(`⚠️ Blocked login attempt to archived sponsor portal: brandId=${brand.id}, name=${brand.name}`);
      return res.status(403).json({ 
        error: 'Access denied - Brand archived',
        message: 'This sponsor portal is no longer available.'
      });
    }
    
    // Create session for the sponsor
    const portalCode = await db.query.brandPortalCodes.findFirst({
      where: and(
        eq(brandPortalCodes.brandId, authResult.brandId!),
        eq(brandPortalCodes.isActive, true)
      )
    });
    
    // Set session data
    req.session.sponsorId = portalCode?.id || 0;
    req.session.brandId = brand.id;
    req.session.brandName = brand.name;
    req.session.brandSlug = brand.slug || slugify(brand.name);
    req.session.brandLogoUrl = brand.logoUrl || undefined;
    
    // Save the session
    req.session.save((err) => {
      if (err) {
        console.error('Error saving sponsor session:', err);
        return res.status(500).json({ error: 'Failed to create session' });
      }
      
      console.log(`✅ Sponsor login successful: brandId=${brand.id}, name=${brand.name}`);
      
      // Return success with brand info
      res.json({
        success: true,
        brand: {
          id: brand.id,
          name: brand.name,
          slug: brand.slug || slugify(brand.name),
          logoUrl: brand.logoUrl
        }
      });
    });
  } catch (error) {
    console.error('Error in sponsor login:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Logout route
router.post('/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Error destroying sponsor session:', err);
      return res.status(500).json({ error: 'Failed to logout' });
    }
    
    res.json({ success: true });
  });
});

// Logout alias (clear sponsor cookie and destroy session)
router.post('/logout', (req, res) => {
  try {
    // Destroy session
    req.session.destroy(() => {
      // Clear cookie; rely on default options
      res.clearCookie('sponsor.sid');
      return res.json({ ok: true });
    });
  } catch {
    res.clearCookie('sponsor.sid');
    return res.json({ ok: true });
  }
});

// Get current sponsor info
router.get('/me', requireSponsorAuth, (req, res) => {
  res.json({
    id: req.sponsor!.brandId,
    name: req.sponsor!.brandName,
    slug: req.sponsor!.brandSlug,
    logoUrl: req.sponsor!.brandLogoUrl
  });
});

// Schema for range validation
const rangeSchema = z.enum(['7d', '30d', '90d', 'all']).default('30d');

// Get KPIs for sponsor overview
router.get('/overview/kpis', requireSponsorAuth, async (req, res) => {
  try {
    const brandId = req.sponsor!.brandId;
    const range = rangeSchema.parse(req.query.range);
    
    // Calculate date range
    let dateFilter = sql`1=1`;
    if (range === '7d') {
      dateFilter = sql`pv.published_at >= NOW() - INTERVAL '7 days'`;
    } else if (range === '30d') {
      dateFilter = sql`pv.published_at >= NOW() - INTERVAL '30 days'`;
    } else if (range === '90d') {
      dateFilter = sql`pv.published_at >= NOW() - INTERVAL '90 days'`;
    }
    
    // Get total views (inclure lignes sans pv.brand_id via join)
    const viewsResult = await db.execute(sql`
      SELECT COALESCE(SUM(pv.views), 0) as total_views
      FROM published_videos pv
      LEFT JOIN videos v ON pv.video_id = v.id
      WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
      AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
      AND ${dateFilter}
    `);
    
    const totalViews = parseInt(viewsResult.rows[0]?.total_views || '0', 10);
    
    // Get approved/active video count
    const videosResult = await db.execute(sql`
      SELECT COUNT(*) as video_count
      FROM published_videos pv
      LEFT JOIN videos v ON pv.video_id = v.id
      WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
      AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
      AND ${dateFilter}
    `);
    
    const approvedCount = parseInt(videosResult.rows[0]?.video_count || '0', 10);
    
    // Get top creator
    const topCreatorResult = await db.execute(sql`
      SELECT 
        u.username as creator_name,
        COUNT(*) as video_count
      FROM published_videos pv
      LEFT JOIN videos v ON pv.video_id = v.id
      JOIN users u ON pv.user_id = u.id
      WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
      AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
      AND ${dateFilter}
      GROUP BY u.username
      ORDER BY video_count DESC
      LIMIT 1
    `);
    
    const topCreator = topCreatorResult.rows[0]?.creator_name || null;
    
    // Get top video
    const topVideoResult = await db.execute(sql`
      SELECT 
        pv.id,
        pv.title,
        pv.views
      FROM published_videos pv
      LEFT JOIN videos v ON pv.video_id = v.id
      WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
      AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
      AND ${dateFilter}
      ORDER BY pv.views DESC
      LIMIT 1
    `);
    
    const topVideo = topVideoResult.rows[0] ? {
      id: topVideoResult.rows[0].id,
      title: topVideoResult.rows[0].title,
      views: parseInt(topVideoResult.rows[0].views || '0', 10)
    } : null;
    
    // Calculate estimated spend
    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, brandId),
      columns: {
        payoutPerMillionCents: true
      }
    });
    const ppmCents = Number(brand?.payoutPerMillionCents || parseInt(process.env.FALLBACK_CPM || '100000', 10));
    const estimatedSpend = (totalViews * ppmCents) / (100 * 1_000_000);
    
    res.json({
      views: totalViews,
      videosCount: approvedCount,
      estimatedSpend,
      topCreator,
      topVideo,
      totalViews,
      approvedCount
    });
  } catch (error) {
    console.error('Error fetching sponsor KPIs:', error);
    res.status(500).json({ error: 'Failed to fetch KPIs' });
  }
});

// Get timeseries data for sponsor overview
router.get('/overview/timeseries', requireSponsorAuth, async (req, res) => {
  try {
    const brandId = req.sponsor!.brandId;
    const range = rangeSchema.parse(req.query.range);
    
    // Determine interval and date range
    let days = 30;
    let interval: 'day' | 'week' | 'month' = 'day';
    
    if (range === '7d') {
      days = 7;
      interval = 'day';
    } else if (range === '30d') {
      days = 30;
      interval = 'day';
    } else if (range === '90d') {
      days = 90;
      interval = 'week';
    } else if (range === 'all') {
      days = 365;
      interval = 'month';
    }
    
    // Construire des fragments non paramétrés pour INTERVAL
    const startInterval = days === 7 ? sql`INTERVAL '7 days'`
      : days === 30 ? sql`INTERVAL '30 days'`
      : days === 90 ? sql`INTERVAL '90 days'`
      : sql`INTERVAL '365 days'`;
    
    const stepInterval = interval === 'day' ? sql`INTERVAL '1 day'`
      : interval === 'week' ? sql`INTERVAL '1 week'`
      : sql`INTERVAL '1 month'`;
    
    // Exécuter la requête en fonction de l'intervalle (éviter les paramètres sur 'day'/'week'/'month')
    let timeseriesResult;
    if (interval === 'day') {
      timeseriesResult = await db.execute(sql`
        WITH dates AS (
          SELECT generate_series(
            CURRENT_DATE - ${startInterval},
            CURRENT_DATE,
            ${stepInterval}
          ) AS date
        ),
        daily_stats AS (
          SELECT 
            DATE_TRUNC('day', pv.published_at) AS date,
            SUM(pv.views) AS views
          FROM published_videos pv
          LEFT JOIN videos v ON pv.video_id = v.id
          WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
          AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
          AND pv.published_at >= CURRENT_DATE - ${startInterval}
          GROUP BY DATE_TRUNC('day', pv.published_at)
        )
        SELECT 
          dates.date,
          COALESCE(daily_stats.views, 0) AS views
        FROM dates
        LEFT JOIN daily_stats ON dates.date = daily_stats.date
        ORDER BY dates.date
      `);
    } else if (interval === 'week') {
      timeseriesResult = await db.execute(sql`
        WITH dates AS (
          SELECT generate_series(
            CURRENT_DATE - ${startInterval},
            CURRENT_DATE,
            ${stepInterval}
          ) AS date
        ),
        daily_stats AS (
          SELECT 
            DATE_TRUNC('week', pv.published_at) AS date,
            SUM(pv.views) AS views
          FROM published_videos pv
          LEFT JOIN videos v ON pv.video_id = v.id
          WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
          AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
          AND pv.published_at >= CURRENT_DATE - ${startInterval}
          GROUP BY DATE_TRUNC('week', pv.published_at)
        )
        SELECT 
          dates.date,
          COALESCE(daily_stats.views, 0) AS views
        FROM dates
        LEFT JOIN daily_stats ON dates.date = daily_stats.date
        ORDER BY dates.date
      `);
    } else {
      timeseriesResult = await db.execute(sql`
        WITH dates AS (
          SELECT generate_series(
            CURRENT_DATE - ${startInterval},
            CURRENT_DATE,
            ${stepInterval}
          ) AS date
        ),
        daily_stats AS (
          SELECT 
            DATE_TRUNC('month', pv.published_at) AS date,
            SUM(pv.views) AS views
          FROM published_videos pv
          LEFT JOIN videos v ON pv.video_id = v.id
          WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
          AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
          AND pv.published_at >= CURRENT_DATE - ${startInterval}
          GROUP BY DATE_TRUNC('month', pv.published_at)
        )
        SELECT 
          dates.date,
          COALESCE(daily_stats.views, 0) AS views
        FROM dates
        LEFT JOIN daily_stats ON dates.date = daily_stats.date
        ORDER BY dates.date
      `);
    }
    
    const series = timeseriesResult.rows.map((row: any) => ({
      date: new Date(row.date).toISOString().split('T')[0],
      views: parseInt(row.views || '0', 10)
    }));
    
    res.json(series);
  } catch (error) {
    console.error('Error fetching sponsor timeseries:', error);
    res.status(500).json({ error: 'Failed to fetch timeseries data' });
  }
});

// Get approved videos for sponsor
router.get('/videos/approved', requireSponsorAuth, async (req, res) => {
  try {
    const brandId = req.sponsor!.brandId;
    const range = rangeSchema.parse(req.query.range);
    const page = parseInt((req.query.page as string) || '1', 10);
    const pageSize = parseInt((req.query.pageSize as string) || '10', 10);
    const sortBy = (req.query.sortBy as string || 'date'); // date, views, likes
    const sortOrder = (req.query.sortOrder as string || 'desc'); // asc, desc
    
    let dateFilter = sql`1=1`;
    if (range === '7d') {
      dateFilter = sql`pv.published_at >= NOW() - INTERVAL '7 days'`;
    } else if (range === '30d') {
      dateFilter = sql`pv.published_at >= NOW() - INTERVAL '30 days'`;
    } else if (range === '90d') {
      dateFilter = sql`pv.published_at >= NOW() - INTERVAL '90 days'`;
    }
    
    // Sorting
    let sortClause = sortOrder === 'asc' ? sql`pv.published_at ASC` : sql`pv.published_at DESC`;
    if (sortBy === 'views') {
      sortClause = sortOrder === 'asc' ? sql`pv.views ASC` : sql`pv.views DESC`;
    } else if (sortBy === 'likes') {
      // Fallback: likes not available → use views
      sortClause = sortOrder === 'asc' ? sql`pv.views ASC` : sql`pv.views DESC`;
    }

    // Count
    const countResult = await db.execute(sql`
      SELECT COUNT(*) as total
      FROM published_videos pv
      LEFT JOIN videos v ON pv.video_id = v.id
      WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
      AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
      AND ${dateFilter}
    `);
    const total = parseInt(countResult.rows[0]?.total || '0', 10);

    // Data
    const videosResult = await db.execute(sql`
      SELECT 
        pv.id,
        pv.title,
        pv.platform,
        pv.status,
        pv.published_at as published_at,
        pv.views,
        u.username as creator_name,
        COALESCE(v.external_url, v.processed_url, pv.post_url) as video_url
      FROM published_videos pv
      LEFT JOIN videos v ON pv.video_id = v.id
      JOIN users u ON pv.user_id = u.id
      WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
      AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
      AND ${dateFilter}
      ORDER BY ${sortClause}
      LIMIT ${pageSize}
      OFFSET ${(page - 1) * pageSize}
    `);

    const videos = videosResult.rows.map((row: any) => ({
      id: row.id,
      title: row.title,
      platform: row.platform,
      status: row.status,
      publishedAt: row.published_at,
      views: parseInt(row.views || '0', 10),
      likes: 0,
      comments: 0,
      creatorName: row.creator_name,
      videoUrl: row.video_url
    }));

    res.json({
      videos,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    });
  } catch (error) {
    console.error('Error fetching sponsor videos:', error);
    res.status(500).json({ error: 'Failed to fetch videos' });
  }
});

// Export approved videos as CSV (brand-scoped)
router.get('/videos/approved.csv', requireSponsorAuth, async (req, res) => {
try {
  const brandId = req.sponsor!.brandId;
  const range = rangeSchema.parse(req.query.range);
  
  let dateFilter = sql`1=1`;
  if (range === '7d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '7 days'`; }
  else if (range === '30d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '30 days'`; }
  else if (range === '90d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '90 days'`; }
  
  const videosResult = await db.execute(sql`
    SELECT 
      pv.id,
      pv.title,
      pv.platform,
      pv.status,
      pv.published_at as published_at,
      pv.views,
      0 as likes,
      0 as comments,
      u.username as creator_name,
      COALESCE(v.external_url, v.processed_url, pv.post_url) as video_url
    FROM published_videos pv
    LEFT JOIN videos v ON pv.video_id = v.id
    JOIN users u ON pv.user_id = u.id
    WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
    AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
    AND ${dateFilter}
    ORDER BY pv.published_at DESC
  `);
  
  let csv = 'ID,Title,Platform,Status,Published Date,Views,Likes,Comments,Creator,Video URL\n';
  
  videosResult.rows.forEach((row: any) => {
    const title = `"${String(row.title || '').replace(/\"/g, '""')}"`;
    const videoUrl = `"${row.video_url || ''}"`;
    csv += [
      row.id,
      title,
      row.platform,
      row.status,
      new Date(row.published_at).toISOString().split('T')[0],
      row.views || 0,
      row.likes || 0,
      row.comments || 0,
      row.creator_name,
      videoUrl
    ].join(',') + '\n';
  });
  
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="sponsor-videos-${req.sponsor!.brandSlug}-${range}.csv"`);
  res.send(csv);
} catch (error) {
  console.error('Error exporting sponsor videos to CSV:', error);
  res.status(500).json({ error: 'Failed to export videos to CSV' });
}
});

// GET /api/sponsor/videos - brand scoped
router.get('/videos', requireSponsorAuth, async (req, res) => {
try {
  const brandId = req.sponsor!.brandId;
  const range = (req.query.range as string) || '30d';
  const page = parseInt((req.query.page as string) || '1', 10);
  const pageSize = parseInt((req.query.pageSize as string) || '10', 10);
  const sort = (req.query.sort as string) || 'recent';
  const dir = ((req.query.dir as string) || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';
  const search = ((req.query.search as string) || '').trim();

  let dateFilter = sql`1=1`;
  if (range === '7d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '7 days'`; }
  else if (range === '30d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '30 days'`; }
  else if (range === '90d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '90 days'`; }

  let sortClause = dir === 'asc' ? sql`pv.published_at ASC` : sql`pv.published_at DESC`;
  if (sort === 'views') sortClause = dir === 'asc' ? sql`pv.views ASC` : sql`pv.views DESC`;
  else if (sort === 'likes') sortClause = dir === 'asc' ? sql`pv.views ASC` : sql`pv.views DESC`;

  const searchFilter = search ? sql`AND (pv.title ILIKE ${'%' + search + '%'} OR u.username ILIKE ${'%' + search + '%'})` : sql``;

  // Fetch brand CPM once for per-row spend calculation
  const brandRow = await db.query.brands.findFirst({
    where: eq(brands.id, brandId),
    columns: { payoutPerMillionCents: true }
  });
  const ppmCents = Number(brandRow?.payoutPerMillionCents || parseInt(process.env.FALLBACK_CPM || '100000', 10));

  const countResult = await db.execute(sql`
    SELECT COUNT(*) as total
    FROM published_videos pv
    LEFT JOIN videos v ON pv.video_id = v.id
    JOIN users u ON pv.user_id = u.id
    WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
    AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
    AND ${dateFilter}
    ${search ? searchFilter : sql``}
  `);
  const total = parseInt(countResult.rows[0]?.total || '0', 10);

  const rowsResult = await db.execute(sql`
    SELECT 
      pv.id,
      pv.title,
      pv.platform,
      pv.published_at as published_at,
      pv.status,
      pv.views,
      0 as likes,
      0 as comments,
      u.username as creator_name,
      COALESCE(v.external_url, v.processed_url, pv.post_url) as video_url
    FROM published_videos pv
    LEFT JOIN videos v ON pv.video_id = v.id
    JOIN users u ON pv.user_id = u.id
    WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
    AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
    AND ${dateFilter}
    ${search ? searchFilter : sql``}
    ORDER BY ${sortClause}
    LIMIT ${pageSize}
    OFFSET ${(page - 1) * pageSize}
  `);

  const items = rowsResult.rows.map((row: any) => ({
    id: row.id,
    title: row.title,
    platform: row.platform,
    publishedAt: row.published_at,
    status: row.status,
    views: parseInt(row.views || '0', 10),
    likes: parseInt(row.likes || '0', 10),
    comments: parseInt(row.comments || '0', 10),
    creatorName: row.creator_name,
    videoUrl: row.video_url,
    estimatedSpend: (parseInt(row.views || '0', 10) * ppmCents) / (100 * 1_000_000)
  }));

  res.json({ items, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
} catch (error) {
  console.error('Error fetching sponsor videos:', error);
  res.status(500).json({ error: 'Failed to fetch videos' });
}
});

// CSV alias for videos
router.get('/videos.csv', requireSponsorAuth, async (req, res) => {
try {
  const brandId = req.sponsor!.brandId;
  const range = (req.query.range as string) || '30d';

  let dateFilter = sql`1=1`;
  if (range === '7d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '7 days'`; }
  else if (range === '30d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '30 days'`; }
  else if (range === '90d') { dateFilter = sql`pv.published_at >= NOW() - INTERVAL '90 days'`; }

  const videosResult = await db.execute(sql`
    SELECT pv.id, pv.title, pv.platform, pv.status, pv.published_at as published_at,
           pv.views, 0 as likes, 0 as comments, u.username as creator_name,
           COALESCE(v.external_url, v.processed_url, pv.post_url) as video_url
    FROM published_videos pv
    LEFT JOIN videos v ON pv.video_id = v.id
    JOIN users u ON pv.user_id = u.id
    WHERE COALESCE(pv.brand_id, v.brand_id) = ${brandId}
    AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
    AND ${dateFilter}
    ORDER BY pv.published_at DESC
  `);

  let csv = 'ID,Title,Platform,Status,Published Date,Views,Likes,Comments,Creator,Video URL\n';
  videosResult.rows.forEach((row: any) => {
    const title = `"${String(row.title || '').replace(/\"/g, '""')}"`;
    const videoUrl = `"${row.video_url || ''}"`;
    csv += [row.id, title, row.platform, row.status, new Date(row.published_at).toISOString().split('T')[0], row.views || 0, row.likes || 0, row.comments || 0, row.creator_name, videoUrl].join(',') + '\n';
  });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="sponsor-videos-${req.sponsor!.brandSlug}-${range}.csv"`);
  res.send(csv);
} catch (error) {
  console.error('Error exporting sponsor videos CSV:', error);
  res.status(500).json({ error: 'Failed to export videos CSV' });
}
});

export default router;