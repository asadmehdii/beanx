import { db } from "./db.js";
import { eq, and, or } from "drizzle-orm";
import { publishedVideos, connectedAccounts, brands, fraudDetection } from "../shared/schema.js";
import { google } from "googleapis";
import { getYouTubeRedirectUri } from "./routes.js";
import fs from 'fs';
import path from 'path';
import { schedule } from 'node-cron';
import { sql } from "drizzle-orm";
import { getVideoStats } from './platformApis.js';

// NOTE: Earnings_cents are computed from brands.default_cpm
// USD/EUR is assumed from business context; values are treated as currency units, stored in cents.

// Helper to create a fraud case if not already present
async function createFraudCaseIfNeeded(params: {
  userId: number,
  publishedVideoId: number,
  platform: string,
  views: number,
  likes: number,
  comments: number,
}): Promise<void> {
  const { userId, publishedVideoId, platform, views, likes, comments } = params;
  if (views <= 1000) return; // Rule 1: analyze only if > 1000 views

  const engagementRatio = views > 0 ? ((likes + comments) / views) * 100 : 0;
  let shouldFlag = false;
  let rule = '';
  let severity = 'medium';

  // Rule 4: absolute low likes with high views
  if (views > 10_000 && likes < 200) {
    shouldFlag = true;
    rule = 'absolute_low_likes';
    severity = 'high';
  } else {
    // Rule 3 thresholds by platform
    const lower = platform.toLowerCase();
    if (lower === 'youtube' || lower === 'google') {
      if (engagementRatio < 1) {
        shouldFlag = true;
        rule = 'low_engagement_youtube';
        severity = 'medium';
      }
    } else if (lower === 'tiktok') {
      if (engagementRatio < 3) {
        shouldFlag = true;
        rule = 'low_engagement_tiktok';
        severity = 'medium';
      }
    }
  }

  if (!shouldFlag) return;

  // Avoid duplicate open cases for the same PV
  const existing = await db.execute(sql`
    SELECT id FROM fraud_detection
    WHERE published_video_id = ${publishedVideoId}
      AND status = 'suspicious'
    LIMIT 1
  `);
  if (existing.rows && existing.rows.length > 0) return;

  await db.insert(fraudDetection).values({
    userId,
    publishedVideoId,
    type: rule || 'suspicious_activity',
    severity,
    status: 'suspicious',
    details: {
      platform,
      views,
      likes,
      comments,
      engagementRatio,
      rule
    },
  });
}

/**
 * TikTok stats update job (mirrors YouTube logic)
 */
export async function updateTikTokStats(): Promise<{ processed: number; updated: number; errors: number; skipped: number }> {
  console.log("[CRON] Starting TikTok stats update job");
  let processed = 0;
  let updated = 0;
  let errors = 0;
  let skipped = 0;

  try {
    // Users with TikTok videos and potential tokens
    const usersWithTikTokVideos = await db
      .select({
        userId: publishedVideos.userId,
      })
      .from(publishedVideos)
      .where(eq(publishedVideos.platform, 'tiktok'))
      .groupBy(publishedVideos.userId);

    console.log(`[CRON] Found ${usersWithTikTokVideos.length} users with TikTok videos`);

    // Cache CPM by brand
    const brandCpmCache = new Map<number, number>();

    for (const user of usersWithTikTokVideos) {
      try {
        // Fetch all TikTok PV rows for this user
        const userVideos = await db
          .select({
            id: publishedVideos.id,
            videoId: publishedVideos.postId,
            title: publishedVideos.title,
            brandId: publishedVideos.brandId,
            previousViews: (publishedVideos as any).previousViews,
          })
          .from(publishedVideos)
          .where(and(eq(publishedVideos.userId, user.userId), eq(publishedVideos.platform, 'tiktok')));

        if (userVideos.length === 0) continue;

        for (const pvRow of userVideos) {
          processed++;
          try {
            // Get stats via facade (handles token lookup internally)
            const stats = await getVideoStats('tiktok', pvRow.videoId, user.userId);
            if (!stats || typeof stats.views !== 'number') {
              console.log(`[CRON] TikTok stats unavailable (not authorized/not verified) user=${user.userId}, pv=${pvRow.id}`);
              skipped++;
              continue;
            }

            const viewCount = Math.max(0, Math.floor(stats.views));

            // Resolve payout per million cents
            let ppmCents = 0;
            const bId = pvRow.brandId as number | null;
            if (bId && brandCpmCache.has(bId)) {
              ppmCents = brandCpmCache.get(bId)!;
            } else if (bId) {
              const brandRow = await db.query.brands.findFirst({ where: eq(brands.id, bId), columns: { payoutPerMillionCents: true } });
              ppmCents = Number(brandRow?.payoutPerMillionCents || 0);
              brandCpmCache.set(bId, ppmCents);
            }
            const earningsCents = Math.round((viewCount * ppmCents) / 1_000_000);
            const previousViews = (pvRow as any).previousViews || 0;

            await db.execute(sql`
              UPDATE published_videos
              SET 
                views = ${viewCount},
                previous_views = ${previousViews},
                earnings_cents = COALESCE(${earningsCents}, 0),
                earnings = COALESCE(${earningsCents}::bigint, 0)::decimal / 100.0
              WHERE id = ${pvRow.id}
            `);

            // Anti-fraud: compute engagement and flag if necessary
            const likes = Number((stats as any)?.platformSpecific?.likes || 0);
            const comments = Number((stats as any)?.platformSpecific?.comments || 0);
            await createFraudCaseIfNeeded({
              userId: user.userId,
              publishedVideoId: pvRow.id,
              platform: 'tiktok',
              views: viewCount,
              likes,
              comments,
            });

            updated++;
            console.log(`[CRON] platform=tiktok pv=${pvRow.id} brandId=${bId ?? 'null'} videoId=${pvRow.videoId} ${previousViews}→${viewCount} views, earnings_cents=${earningsCents}`);
          } catch (rowErr: any) {
            // Backoff on rate-limit
            const status = rowErr?.response?.status;
            if (status === 429) {
              console.warn(`[CRON] Rate limit hit for user ${user.userId}. Backing off.`);
            } else {
              console.error(`[CRON] Error updating TikTok video pv=${pvRow.id}`, rowErr);
            }
            errors++;
          }
        }
      } catch (userErr) {
        console.error(`[CRON] Error processing user ${user.userId}:`, userErr);
        errors++;
      }
    }

    console.log(`[CRON] TikTok update job finished: processed=${processed}, updated=${updated}, skipped=${skipped}, errors=${errors}`);
    return { processed, updated, errors, skipped };
  } catch (err) {
    console.error('[CRON] TikTok update job failed:', err);
    return { processed, updated, errors: errors + 1, skipped };
  }
}

export async function runTikTokStatsCron() {
  console.log('[CRON] Manual execution of TikTok stats update');
  return await updateTikTokStats();
}

/**
 * Fonction principale pour mettre à jour les statistiques des vidéos YouTube
 */
export async function updateYouTubeStats(): Promise<{
  processed: number;
  updated: number;
  errors: number;
}> {
  console.log("[CRON] Starting YouTube stats update job");
  let processed = 0;
  let updated = 0;
  let errors = 0;

  try {
    // Fetch users with connected Google accounts
    const usersWithGoogle = await db
      .select({
        userId: connectedAccounts.userId,
        accessToken: connectedAccounts.accessToken,
        refreshToken: connectedAccounts.refreshToken,
      })
      .from(connectedAccounts)
      .where(or(eq(connectedAccounts.platform, 'google'), eq(connectedAccounts.platform, 'youtube')))
      .groupBy(connectedAccounts.userId, connectedAccounts.accessToken, connectedAccounts.refreshToken);

    // Cache CPM by brand to avoid repeated lookups
    const brandCpmCache = new Map<number, number>();

    for (const user of usersWithGoogle) {
      try {
        // Configurer OAuth2 client
        const oauth2Client = new google.auth.OAuth2({
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          redirectUri: getYouTubeRedirectUri(),
        });

        oauth2Client.setCredentials({
          access_token: user.accessToken,
          refresh_token: user.refreshToken
        });
        
        // Initialiser le client YouTube API
        const youtube = google.youtube({
          version: 'v3',
          auth: oauth2Client
        });
        
        // Récupérer toutes les vidéos YouTube de l'utilisateur (inclure brandId)
        const userVideos = await db
          .select({
            id: publishedVideos.id,
            videoId: publishedVideos.postId,
            title: publishedVideos.title,
            previousViews: (publishedVideos as any).previousViews,
            brandId: publishedVideos.brandId
          })
          .from(publishedVideos)
          .where(
            and(
              eq(publishedVideos.userId, user.userId),
              eq(publishedVideos.platform, 'youtube')
            )
          );
        
        console.log(`[CRON] Processing ${userVideos.length} videos for user ${user.userId}`);
        
        // Traiter les vidéos par lots de 50 (limite de l'API YouTube)
        for (let i = 0; i < userVideos.length; i += 50) {
          const batch = userVideos.slice(i, i + 50);
          processed += batch.length;
          
          try {
            // Récupérer les statistiques pour ce lot de vidéos
            const response = await youtube.videos.list({
              part: ['statistics'],
              id: batch.map((video: any) => video.videoId)
            });
            
            // Mettre à jour chaque vidéo avec ses statistiques
            for (const item of response.data.items || []) {
              const videoId = item.id as string;
              const stats: any = item.statistics as any;
              const viewCount = parseInt(stats?.viewCount || '0', 10);
              const likeCount = parseInt(stats?.likeCount || '0', 10);
              const commentCount = parseInt(stats?.commentCount || '0', 10);
              
              // Trouver la vidéo correspondante dans notre lot
              const pvRow = batch.find((v: any) => v.videoId === videoId);
              if (!pvRow) continue;
              
              // Récupérer payout per million (en cents) de la marque (en cache)
              let ppmCents = 0;
              const bId = pvRow.brandId as number | null;
              if (bId && brandCpmCache.has(bId)) {
                ppmCents = brandCpmCache.get(bId)!;
              } else if (bId) {
                const brandRow = await db.query.brands.findFirst({ where: eq(brands.id, bId), columns: { payoutPerMillionCents: true } });
                ppmCents = Number(brandRow?.payoutPerMillionCents || 0);
                brandCpmCache.set(bId, ppmCents);
              }
              // Calculer earnings_cents = round(views * payout_per_million_cents / 1_000_000)
              const earningsCents = Math.round((viewCount * ppmCents) / 1_000_000);
              const previousViews = (pvRow as any).previousViews || 0;
              
              // Mettre à jour published_videos: views + earnings_cents (et maintenir earnings float pour compat)
              await db.execute(sql`
                UPDATE published_videos
                SET 
                  views = ${viewCount},
                  previous_views = ${previousViews},
                  earnings_cents = COALESCE(${earningsCents}, 0),
                  earnings = COALESCE(${earningsCents}::bigint, 0)::decimal / 100.0
                WHERE id = ${pvRow.id}
              `);

              // Anti-fraud: compute engagement and flag if necessary
              await createFraudCaseIfNeeded({
                userId: user.userId,
                publishedVideoId: pvRow.id,
                platform: 'youtube',
                views: viewCount,
                likes: likeCount,
                comments: commentCount,
              });
              
              updated++;
              console.log(`[CRON] Updated PV ${pvRow.id} (${pvRow.title}): views=${viewCount}, likes=${likeCount}, comments=${commentCount}, earnings_cents=${earningsCents}`);
            }
          } catch (batchError) {
            console.error(`[CRON] Error processing batch for user ${user.userId}:`, batchError);
            errors += batch.length;
          }
        }
      } catch (userErr) {
        console.error(`[CRON] Error processing YouTube for user ${user.userId}:`, userErr);
        errors++;
      }
    }

    console.log(`[CRON] YouTube update job finished: processed=${processed}, updated=${updated}, errors=${errors}`);
    return { processed, updated, errors };
  } catch (err) {
    console.error('[CRON] YouTube update job failed:', err);
    return { processed, updated, errors: errors + 1 };
  }
}

export async function runYouTubeStatsCron() {
  console.log("[CRON] Manual execution of YouTube stats update");
  return await updateYouTubeStats();
}

export function setupCronJobs() {
  // Nettoyer les fichiers temporaires tous les jours à minuit
  schedule('0 0 * * *', async () => {
    console.log('🧹 Running scheduled cleanup of temporary files');
    await cleanupTemporaryFiles();
  });
  
  console.log('✅ Cron jobs configured');
}

async function cleanupTemporaryFiles() {
  const tempDirs = [
    path.join(process.cwd(), 'uploads', 'temp'),
    path.join(process.cwd(), 'uploads', 'processed')
  ];
  
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000; // 24 heures
  let totalCleaned = 0;
  
  for (const dir of tempDirs) {
    if (!fs.existsSync(dir)) {
      console.log(`Directory does not exist: ${dir}`);
      continue;
    }
    
    try {
      const files = fs.readdirSync(dir);
      
      for (const file of files) {
        const filePath = path.join(dir, file);
        
        try {
          const stats = fs.statSync(filePath);
          
          // Vérifier si le fichier est plus ancien que maxAge
          if (now - stats.mtimeMs > maxAge) {
            // Vérifier que le fichier n'est pas utilisé dans la base de données
            const isUsedInDb = await isFileUsedInDatabase(filePath);
            
            if (!isUsedInDb) {
              fs.unlinkSync(filePath);
              console.log(`🧹 Deleted old temporary file: ${filePath}`);
              totalCleaned++;
            }
          }
        } catch (err) {
          console.warn(`⚠️ Error processing file ${filePath}:`, err);
        }
      }
    } catch (err) {
      console.error(`❌ Error reading directory ${dir}:`, err);
    }
  }
  
  console.log(`🧹 Cleanup complete. Removed ${totalCleaned} files. (DB untouched) `);
}

async function isFileUsedInDatabase(filePath: string): Promise<boolean> {
  const { db } = await import('./db.js');
  
  const normalizedPath = filePath.replace(/\\/g, '/');
  const relativePath = '/' + path.relative(process.cwd(), normalizedPath);
  
  const result = await db.execute(sql`
    SELECT COUNT(*) as count
    FROM videos
    WHERE url = ${relativePath}
    OR processed_url = ${relativePath}
    OR thumbnail_url = ${relativePath}
  `);
  
  if (result.rows && (result.rows[0] as any) && Number((result.rows[0] as any).count) > 0) {
    return true;
  }
  
  return false;
}

// Exécution initiale
updateYouTubeStats()
  .then(result => {
    console.log("[CRON] Initial YouTube stats update completed:", result);
  })
  .catch(error => {
    console.error("[CRON] Initial YouTube stats update failed:", error);
  });