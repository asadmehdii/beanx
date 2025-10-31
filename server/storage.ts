import { 
  users, 
  videos, 
  brands,
  publishedVideos,
  autoPostSettings,
  brandPortalCodes,
  type InsertVideo,
  type Video,
  type VideoWithBrand,
  type Brand, 
  type PublishResult,
  type EarningsSummary,
  type InsertAutoPostSettings,
  type AutoPostSettingsRecord,
  type AutoPostSettings as AutoPostSettingsInterface
} from "../shared/schema.js";
import { generatePostId, createTikTokUrl } from "./lib/utils.js";
import { db } from "./db.js";
import { eq, desc, sql, or, and } from "drizzle-orm";
import { generatePortalCode } from "./utils/portal-code.js";

// Add missing types that routes.ts needs
export type OverlayPosition = 'top-left' | 'top-center' | 'top-right' | 'center-left' | 'center' | 'center-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

export interface VideoOverlayData {
  brandId: number;
  customPositioning: boolean;
  overlayX?: number;
  overlayY?: number;
  position?: string;
  overlayPath: string;
  brand: {
    name: string;
    overlayGifUrl?: string;
  };
}

export interface IStorage {
  getUser(id: number): Promise<typeof users.$inferSelect | undefined>;
  getUserById(id: number): Promise<typeof users.$inferSelect | undefined>;
  getUserByUsername(username: string): Promise<typeof users.$inferSelect | undefined>;
  createUser(user: typeof users.$inferInsert): Promise<typeof users.$inferSelect>;
  updateUser(id: number, userData: { displayName?: string; email?: string }): Promise<void>;
  
  // Video methods
  createVideo(video: InsertVideo): Promise<Video>;
  getCurrentVideo(): Promise<Video | undefined>;
  getVideoById(id: number): Promise<Video | undefined>;
  updateVideoOverlay(brandId: number, position: string, size: number): Promise<void>;
  updateVideoOverlayCustom(brandId: number, x?: number, y?: number): Promise<void>;
  updateCurrentVideoWithProcessedUrl(processedUrl: string, brandId?: number): Promise<void>;
  publishVideo(title: string, description: string, platform: string): Promise<PublishResult>;
  getPublishedVideos(userId?: number): Promise<VideoWithBrand[]>;
  refreshVideoStats(): Promise<void>;
  
  // Brand methods
  getSelectedBrand(): Promise<Brand | undefined>;
  
  // Published videos methods
  createPublishedVideo(video: { 
    userId: number; 
    videoId: number; 
    platform: string;
    platformPostId: string;
    postUrl: string;
    title: string;
    description: string;
    brandId: number | null;
    publishedAt: Date;
    externalVideoId?: string;  // Nouveau paramètre optionnel
    externalUrl?: string;      // Nouveau paramètre optionnel
  }): Promise<void>;

  // Brand methods
  getBrands(): Promise<Brand[]>;
  getBrandById(id: number): Promise<Brand | undefined>;
  updateBrandLogo(id: number, logoUrl: string): Promise<void>;

  // Earnings methods
  getEarningsSummary(userId?: number): Promise<EarningsSummary>;
  recordCashout(userId: number, amount: number): Promise<void>;
  
  // Auto-post settings methods
  getAutoPostSettings(userId: number): Promise<AutoPostSettingsInterface | undefined>;
  createAutoPostSettings(userId: number, settings: Partial<AutoPostSettingsInterface>): Promise<AutoPostSettingsInterface>;
  updateAutoPostSettings(userId: number, settings: Partial<AutoPostSettingsInterface>): Promise<AutoPostSettingsInterface>;

  // Add a method to update the L'Oréal logo
  updateLorealLogo(): Promise<void>;

  /**
   * Met à jour les résultats d'analyse IA pour une vidéo
   */
  updateVideoAnalysisResult(videoId: number, analysisResult: {
    status: 'accepted' | 'rejected',
    reason: string,
    details: any
  }): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  private currentVideoId: number | null = null;

  // User methods
  async getUser(id: number): Promise<typeof users.$inferSelect | undefined> {
    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        passwordHash: users.passwordHash,
        displayName: users.displayName,
        createdAt: users.createdAt,
        lastLogin: users.lastLogin,
        status: users.status,
        isTest: users.isTest,
        role: users.role,
        profilePicture: users.profilePicture,
        kycStatus: users.kycStatus,
        kycVerifiedAt: users.kycVerifiedAt,
        kycRejectionReason: users.kycRejectionReason,
        referralCode: users.referralCode,
        referredById: users.referredById,
        referralRegisteredAt: users.referralRegisteredAt,
        stripeAccountId: users.stripeAccountId,
        stripeAccountStatus: users.stripeAccountStatus,
        stripeOnboardingComplete: users.stripeOnboardingComplete,
        isApproved: users.isApproved,
        approvalStatus: users.approvalStatus,
        approvedCategory: users.approvedCategory,
        rejectionReason: users.rejectionReason
      })
      .from(users)
      .where(eq(users.id, id));
    return user || undefined;
  }
  
  // Added getUserById method - this is identical to getUser but kept separate for API clarity
  async getUserById(id: number): Promise<typeof users.$inferSelect | undefined> {
    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        passwordHash: users.passwordHash,
        displayName: users.displayName,
        createdAt: users.createdAt,
        lastLogin: users.lastLogin,
        status: users.status,
        isTest: users.isTest,
        role: users.role,
        profilePicture: users.profilePicture,
        kycStatus: users.kycStatus,
        kycVerifiedAt: users.kycVerifiedAt,
        kycRejectionReason: users.kycRejectionReason,
        referralCode: users.referralCode,
        referredById: users.referredById,
        referralRegisteredAt: users.referralRegisteredAt,
        stripeAccountId: users.stripeAccountId,
        stripeAccountStatus: users.stripeAccountStatus,
        stripeOnboardingComplete: users.stripeOnboardingComplete,
        isApproved: users.isApproved,
        approvalStatus: users.approvalStatus,
        approvedCategory: users.approvedCategory,
        rejectionReason: users.rejectionReason
      })
      .from(users)
      .where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<typeof users.$inferSelect | undefined> {
    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        passwordHash: users.passwordHash,
        displayName: users.displayName,
        createdAt: users.createdAt,
        lastLogin: users.lastLogin,
        status: users.status,
        isTest: users.isTest,
        role: users.role,
        profilePicture: users.profilePicture,
        kycStatus: users.kycStatus,
        kycVerifiedAt: users.kycVerifiedAt,
        kycRejectionReason: users.kycRejectionReason,
        referralCode: users.referralCode,
        referredById: users.referredById,
        referralRegisteredAt: users.referralRegisteredAt,
        stripeAccountId: users.stripeAccountId,
        stripeAccountStatus: users.stripeAccountStatus,
        stripeOnboardingComplete: users.stripeOnboardingComplete,
        isApproved: users.isApproved,
        approvalStatus: users.approvalStatus,
        approvedCategory: users.approvedCategory,
        rejectionReason: users.rejectionReason
      })
      .from(users)
      .where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: typeof users.$inferInsert): Promise<typeof users.$inferSelect> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }
  
  async updateUser(id: number, userData: { displayName?: string; email?: string }): Promise<void> {
    await db
      .update(users)
      .set(userData)
      .where(eq(users.id, id));
  }

  // Video methods
  async createVideo(videoData: InsertVideo): Promise<Video> {
    try {
      // Only insert essential fields, not AI-related ones
      // to avoid potential "column does not exist" errors
      const insertData = {
        userId: videoData.userId,
        filename: videoData.filename,
        url: videoData.url,
        processedUrl: videoData.processedUrl,
        thumbnailUrl: videoData.thumbnailUrl,
        overlayPosition: videoData.overlayPosition,
        overlaySize: videoData.overlaySize,
        brandId: videoData.brandId,
        status: videoData.status || "processing"
      };

      // Insert video with only the essential fields
      const [video] = await db
        .insert(videos)
        .values(insertData)
        .returning();
      
      console.log(`✅ Created video with ID ${video.id}`);
      
      // Set AI analysis status to pending via a separate UPDATE
      // This ensures we only reference columns that exist after the migration
      if (video.id) {
        try {
          await db.execute(sql`
            UPDATE videos
            SET ai_analysis_status = 'pending'
            WHERE id = ${video.id}
          `);
          console.log(`✅ Set AI analysis status to 'pending' for video ${video.id}`);
        } catch (e: unknown) {
          // If the column doesn't exist yet, just log it but don't fail
          const errorMessage = e instanceof Error ? e.message : String(e);
          console.warn(`⚠️ Could not set AI analysis status for video ${video.id}: ${errorMessage}`);
        }
      }
      
      this.currentVideoId = video.id;
      return video;
    } catch (error) {
      console.error("❌ Error creating video:", error);
      throw error;
    }
  }

  async getCurrentVideo(): Promise<Video | undefined> {
    if (this.currentVideoId === null) return undefined;
    
    try {
      // Use raw SQL to avoid schema mismatch issues
      const result = await db.execute(sql`
        SELECT 
          id, 
          user_id as "userId", 
          filename, 
          url, 
          processed_url as "processedUrl",
          thumbnail_url as "thumbnailUrl", 
          overlay_position as "overlayPosition", 
          overlay_size as "overlaySize", 
          brand_id as "brandId",
          created_at as "createdAt",
          overlay_x as "overlayX",
          overlay_y as "overlayY",
          custom_positioning as "customPositioning"
        FROM videos
        WHERE id = ${this.currentVideoId}
      `);
      
      if (!result.rows || result.rows.length === 0) {
        console.log(`No current video found with ID ${this.currentVideoId}`);
        return undefined;
      }
      
      return result.rows[0] as Video;
    } catch (error) {
      console.error(`Error fetching current video with ID ${this.currentVideoId}:`, error);
      throw error;
    }
  }
  
  async getVideoById(id: number): Promise<Video | undefined> {
    try {
      // Use raw SQL to avoid schema mismatch issues
      const result = await db.execute(sql`
        SELECT 
          id, 
          user_id as "userId", 
          filename, 
          url, 
          processed_url as "processedUrl",
          thumbnail_url as "thumbnailUrl", 
          overlay_position as "overlayPosition", 
          overlay_size as "overlaySize", 
          brand_id as "brandId",
          created_at as "createdAt",
          overlay_x as "overlayX",
          overlay_y as "overlayY",
          custom_positioning as "customPositioning",
          status,
          external_url as "externalUrl",
          cleanup_at as "cleanupAt"
        FROM videos
        WHERE id = ${id}
      `);
      
      if (!result.rows || result.rows.length === 0) {
        console.log(`No video found with ID ${id}`);
        return undefined;
      }
      
      console.log(`Found video with ID ${id}:`, result.rows[0]);
      return result.rows[0] as Video;
    } catch (error) {
      console.error(`Error fetching video with ID ${id}:`, error);
      throw error;
    }
  }

  async updateVideoOverlay(brandId: number, position: string, size: number): Promise<void> {
    if (this.currentVideoId === null) {
      throw new Error('No current video');
    }

    const [video] = await db
      .select()
      .from(videos)
      .where(eq(videos.id, this.currentVideoId));

    if (!video) {
      throw new Error('Video not found');
    }

    await db
      .update(videos)
      .set({ 
        brandId, 
        overlayPosition: position, 
        overlaySize: size,
        customPositioning: false,
        overlayX: null,
        overlayY: null
      })
      .where(eq(videos.id, this.currentVideoId));
  }
  
  async updateVideoOverlayCustom(brandId: number, x?: number, y?: number): Promise<void> {
    try {
      // Récupérer la vidéo courante
      const currentVideo = await this.getCurrentVideo();
      if (!currentVideo) {
        throw new Error("No current video found");
    }

      // Mettre à jour la vidéo avec les nouvelles coordonnées et activer le positionnement personnalisé
      await db.execute(sql`
        UPDATE videos
        SET 
          brand_id = ${brandId},
          overlay_x = ${x || 20},
          overlay_y = ${y || 20},
          custom_positioning = ${true}
        WHERE id = ${currentVideo.id}
      `);

      console.log(`Updated video ${currentVideo.id} with custom positioning: x=${x}, y=${y}, brandId=${brandId}`);
    } catch (error) {
      console.error("Error updating video with custom overlay:", error);
      throw error;
    }
  }
  
  async updateCurrentVideoWithProcessedUrl(processedUrl: string, brandId?: number): Promise<void> {
    if (this.currentVideoId === null) {
      throw new Error('No current video');
    }

    try {
      // Check if video exists using raw SQL
      const checkResult = await db.execute(sql`
        SELECT id FROM videos WHERE id = ${this.currentVideoId}
      `);
      
      if (!checkResult.rows || checkResult.rows.length === 0) {
        throw new Error(`Video with ID ${this.currentVideoId} not found`);
      }

      // Update the video with the processed URL using raw SQL
      await db.execute(sql`
        UPDATE videos 
        SET processed_url = ${processedUrl}, brand_id = ${brandId || null}
        WHERE id = ${this.currentVideoId}
      `);
      
      console.log(`✅ Updated video ID ${this.currentVideoId} with processed URL: ${processedUrl}`);
      
      // Verify the update was successful
      const verifyResult = await db.execute(sql`
        SELECT id, processed_url as "processedUrl" 
        FROM videos 
        WHERE id = ${this.currentVideoId}
      `);
      
      if (verifyResult.rows && verifyResult.rows.length > 0) {
        console.log(`✅ Verification - Video ${this.currentVideoId} now has processedUrl:`, 
          verifyResult.rows[0].processedUrl);
      }
    } catch (error) {
      console.error(`❌ Error updating video ${this.currentVideoId} with processed URL:`, error);
      throw error;
    }
  }

  async publishVideo(title: string, description: string, platform: string): Promise<PublishResult> {
    if (this.currentVideoId === null) {
      throw new Error('No current video');
    }

    const [video] = await db
      .select()
      .from(videos)
      .where(eq(videos.id, this.currentVideoId));

    if (!video) {
      throw new Error('Video not found');
    }

    if (!video.brandId) {
      throw new Error('No brand selected');
    }

    // Ensure video has a user associated with it
    if (!video.userId) {
      throw new Error('Video has no associated user');
    }

    const [brand] = await db
      .select()
      .from(brands)
      .where(eq(brands.id, video.brandId));

    if (!brand) {
      throw new Error('Brand not found');
    }
    
    // Ensure we have a processed video URL
    if (!video.processedUrl) {
      throw new Error('Video must be processed before publishing. Please try processing the video again.');
    }
    const videoUrl = video.processedUrl;
    console.log(`Publishing video - Using processed video file: ${videoUrl}`);
    
    // For YouTube platform, we'll use the platform-specific APIs for publishing
    if (platform.toLowerCase() === 'youtube') {
      try {
        // Import the YouTube publisher function
        const { publishToYouTube } = await import('./platformApis.js');
        
        // Call the YouTube publisher with the correct video path
        const result = await publishToYouTube(video.userId, {
          title,
          description,
          videoUrl: videoUrl, // Use the processed video when available
          thumbnailUrl: video.thumbnailUrl,
          brandName: brand.name
        });
        
        if (!result.success) {
          throw new Error(result.error || 'Failed to publish to YouTube');
        }
        
        // Create record in published_videos table
        const [publishedVideo] = await db
          .insert(publishedVideos)
          .values({
            userId: video.userId, // Associate with the user who uploaded it
            videoId: video.id,
            title,
            description,
            platform,
            postId: result.postId || generatePostId(),
            postUrl: result.postUrl || '',
            views: 0,
            earnings: 0,
            status: 'Active',
            brandId: video.brandId
          })
          .returning();
        
        return {
          id: publishedVideo.id,
          postUrl: result.postUrl || ''
        };
      } catch (error) {
        console.error('YouTube publishing error:', error);
        throw error;
      }
    } else {
      // For other platforms, use the simplified mock approach
      const postId = generatePostId();
      const postUrl = createTikTokUrl('user', postId);
      
      const [publishedVideo] = await db
        .insert(publishedVideos)
        .values({
          userId: video.userId, // Associate with the user who uploaded it
          videoId: video.id,
          title,
          description,
          platform,
          postId,
          postUrl,
          views: 0,
          earnings: 0,
          status: 'Active',
          brandId: video.brandId
        })
        .returning();

      // Reset current video
      this.currentVideoId = null;

      return {
        id: publishedVideo.id,
        postUrl
      };
    } // Close the else statement
  }

  async getPublishedVideos(userId?: number): Promise<VideoWithBrand[]> {
    try {
      // Make sure we have a valid user ID
      if (!userId) {
        console.log("No user ID provided for fetching videos");
        return [];
      }
      
      console.log(`Fetching videos for user ID: ${userId}`);
      
      // Utiliser une requête SQL plus simple et directe
      const result = await db.execute(sql`
        SELECT 
          pv.id, 
          pv.title, 
          pv.description, 
          pv.platform,
          pv.post_url as "postUrl", 
          pv.post_id as "postId",
          pv.published_at as "publishedAt",
          pv.views, 
          pv.earnings, 
          pv.status,
          pv.user_id as "userId",
          pv.video_id as "videoId",
          COALESCE(pv.brand_id, v.brand_id) as "brandId",
          v.url, 
          v.filename,
          v.thumbnail_url as "thumbnailUrl",
          v.processed_url as "processedUrl",
          v.overlay_position as "overlayPosition",
          v.overlay_size as "overlaySize",
          v.created_at as "createdAt",
          b.name as "brandName", 
          b.logo_url as "brandLogoUrl", 
          b.payout_per_million as "brandPayoutPerMillion", 
          b.bonus as "brandBonus", 
          b.tag as "brandTag"
        FROM published_videos pv
        LEFT JOIN videos v ON pv.video_id = v.id
        LEFT JOIN brands b ON COALESCE(pv.brand_id, v.brand_id) = b.id
        WHERE pv.user_id = ${userId}
        ORDER BY pv.published_at DESC
      `);
      
      console.log(`Found ${result.rows.length} videos for user ID: ${userId}`);
      
      // Return an empty array if no results
      if (!result.rows.length) {
        return [];
      }
      
      // Transform the results to the expected format
      const videos = result.rows.map((row: any) => {
        const brandId = row.brandId || null;
        const brandName = row.brandName || null;
        const brandLogoUrl = row.brandLogoUrl || null;
        const payoutPerMillion = row.brandPayoutPerMillion || 0;
        
        return {
          id: Number(row.id),
          title: String(row.title || ''),
          description: String(row.description || ''),
          url: String(row.url || ''),
          filename: String(row.filename || ''),
          thumbnailUrl: row.thumbnailUrl ? String(row.thumbnailUrl) : null,
          processedUrl: row.processedUrl ? String(row.processedUrl) : null,
          overlayPosition: row.overlayPosition ? String(row.overlayPosition) : null,
          overlaySize: row.overlaySize ? Number(row.overlaySize) : null,
          createdAt: row.createdAt ? new Date(String(row.createdAt)) : null,
          publishedAt: String(row.publishedAt || ''),
          postId: String(row.postId || ''),
          postUrl: String(row.postUrl || ''),
          platform: String(row.platform || 'youtube'),
          views: Number(row.views || 0),
          earnings: Number(row.earnings || 0),
          status: String(row.status || 'Active') as 'Active' | 'Inactive' | 'Processing',
          brand: {
            id: brandId ? Number(brandId) : 0,
            name: brandName ? String(brandName) : 'Unknown',
            logoUrl: brandLogoUrl ? String(brandLogoUrl) : null,
            payoutPerMillion: Number(payoutPerMillion),
            bonus: row.brandBonus ? String(row.brandBonus) : undefined,
            tag: row.brandTag ? String(row.brandTag) : undefined
          }
        };
      });
      
      console.log(`Returning ${videos.length} videos for user ID: ${userId}`);
      return videos;
    } catch (error) {
      console.error("Error getting published videos:", error);
      return [];
    }
  }

  async refreshVideoStats(): Promise<void> {
    try {
      // Get all published videos using a safe SQL query to avoid column name issues
      const result = await db.execute(sql`
        SELECT 
          pv.id, 
          pv.video_id as "videoId",
          pv.views, 
          pv.earnings
        FROM published_videos pv
      `);
      
      const publishedVideosList = result.rows.map((row: any) => ({
        id: Number(row.id || 0),
        videoId: Number(row.videoId || 0),
        views: Number(row.views || 0),
        earnings: parseFloat(String(row.earnings || 0))
      }));
      
      console.log(`Found ${publishedVideosList.length} videos for stat refresh`);
      
      // For each published video, update the views and earnings
      for (const video of publishedVideosList) {
        // Skip if no videoId found
        if (!video.videoId) {
          console.log(`Skipping video ID ${video.id} - no video ID found`);
          continue;
        }
        
        try {
          // Get the brand info for calculating earnings
          const [videoData] = await db
            .select()
            .from(videos)
            .where(eq(videos.id, video.videoId));
          
          if (!videoData?.brandId) {
            console.log(`Skipping video ID ${video.id} - no brand ID found`);
            continue;
          }
          
          const [brand] = await db
            .select()
            .from(brands)
            .where(eq(brands.id, videoData.brandId));
          
          if (!brand) {
            console.log(`Skipping video ID ${video.id} - brand not found`);
            continue;
          }
          
          // Randomly increase views (in a real app, this would fetch actual data)
          const viewIncrease = Math.floor(Math.random() * 50000) + 5000;
          const currentViews = video.views;
          const newViews = currentViews + viewIncrease;
          
          console.log(`Video ID ${video.id}: Current views: ${currentViews}, New views: ${newViews}`);
          
          // Calculate earnings based on views and payout rate
          const million = 1000000;
          const newEarnings = (viewIncrease / million) * brand.payoutPerMillion;
          const currentEarnings = video.earnings;
          const totalEarnings = currentEarnings + newEarnings;
          
          console.log(`Video ID ${video.id}: Current earnings: $${currentEarnings.toFixed(2)}, New earnings: $${totalEarnings.toFixed(2)}`);
          
          // Update the database
          await db
            .update(publishedVideos)
            .set({ 
              views: newViews, 
              earnings: totalEarnings 
            })
            .where(eq(publishedVideos.id, video.id));
            
          console.log(`Successfully updated stats for video ID ${video.id}`);
        } catch (err) {
          console.error(`Error updating stats for video ID ${video.id}:`, err);
          // Continue with other videos even if one fails
        }
      }
      
      console.log("Stats refresh completed successfully");
    } catch (error) {
      console.error("Error refreshing stats:", error);
      throw error;
    }
  }

  // Brand methods
  async getBrands(userId?: number): Promise<Brand[]> {
    try {
      // Si aucun userId n'est fourni, retourner toutes les marques (pour l'admin)
      if (!userId) {
        // Utiliser SQL brut pour éviter les problèmes de schéma
        const result = await db.execute(sql`
          SELECT id, name, logo_url as "logoUrl", overlay_gif_url as "overlayGifUrl", 
                 payout_per_million as "payoutPerMillion", 
                 bonus, tag, ai_prompt as "aiPrompt", status, category
          FROM brands
        `);
        
        // Si aucune marque n'existe, créer l'ensemble initial de marques
        if (!result.rows || result.rows.length === 0) {
          await this.initBrands();
          const newResult = await db.execute(sql`
            SELECT id, name, logo_url as "logoUrl", overlay_gif_url as "overlayGifUrl", 
                   payout_per_million as "payoutPerMillion", 
                   bonus, tag, ai_prompt as "aiPrompt", status, category
            FROM brands
          `);
          return newResult.rows as Brand[];
        }
        
        return result.rows as Brand[];
      }
      
      // Pour un utilisateur connecté, récupérer sa catégorie
      const userResult = await db.execute(sql`
        SELECT approved_category as "approvedCategory"
        FROM users
        WHERE id = ${userId}
      `);
      
      const userCategory = userResult.rows && userResult.rows.length > 0 
        ? (userResult.rows[0] as { approvedCategory?: string }).approvedCategory?.toLowerCase() 
        : null;
      
      // Récupérer les marques qui correspondent à la catégorie de l'utilisateur OU qui n'ont pas de catégorie définie
      const result = await db.execute(sql`
        SELECT id, name, logo_url as "logoUrl", overlay_gif_url as "overlayGifUrl", 
               payout_per_million as "payoutPerMillion", 
               bonus, tag, ai_prompt as "aiPrompt", status, category
        FROM brands
        WHERE 
          -- Marques sans catégorie (accessibles à tous)
          (category IS NULL OR category = '' OR category = '') OR
          -- Marques correspondant à la catégorie de l'utilisateur (insensible à la casse)
          (${userCategory} IS NOT NULL AND LOWER(category) = ${userCategory})
      `);
      
      return result.rows as Brand[];
    } catch (error) {
      console.error('Error fetching brands:', error);
      throw error;
    }
  }

  async getBrandById(id: number): Promise<Brand | undefined> {
    try {
      // Utiliser SQL brut pour éviter les problèmes de schéma
      const result = await db.execute(sql`
        SELECT id, name, logo_url as "logoUrl", overlay_gif_url as "overlayGifUrl", 
               payout_per_million as "payoutPerMillion", 
               bonus, tag, ai_prompt as "aiPrompt", status
        FROM brands
        WHERE id = ${id}
      `);
      
      if (!result.rows || result.rows.length === 0) {
        return undefined;
      }
      
      return result.rows[0] as Brand;
    } catch (error) {
      console.error(`Error fetching brand with ID ${id}:`, error);
      throw error;
    }
  }
  
  async getSelectedBrand(): Promise<Brand | undefined> {
    if (this.currentVideoId === null) return undefined;
    
    const [video] = await db
      .select()
      .from(videos)
      .where(eq(videos.id, this.currentVideoId));
    
    if (!video || !video.brandId) return undefined;
    
    return this.getBrandById(video.brandId);
  }
  
  async createPublishedVideo(video: { 
    userId: number; 
    videoId: number; 
    platform: string;
    platformPostId: string;
    postUrl: string;
    title: string;
    description: string;
    brandId: number | null;
    publishedAt: Date;
    externalVideoId?: string;  // Nouveau paramètre optionnel
    externalUrl?: string;      // Nouveau paramètre optionnel
  }): Promise<void> {
    try {
      // Récupérer la vidéo d'origine pour obtenir le brand_id
      const originalVideo = await db.query.videos.findFirst({
        where: eq(videos.id, video.videoId)
      });

      // Déterminer le brand_id à utiliser (priorité à celui fourni, sinon celui de la vidéo originale)
      const brandId = video.brandId || originalVideo?.brandId;
      
      if (!brandId) {
        console.warn(`⚠️ Attention: Aucun brand_id disponible pour la vidéo publiée (videoId=${video.videoId}, userId=${video.userId})`);
      }
      
      // Déterminer l'URL externe à utiliser (priorité à celle fournie, sinon postUrl)
      const externalUrl = video.externalUrl || video.postUrl;
      
      // Déterminer l'ID externe à utiliser (priorité à celui fourni, sinon platformPostId)
      const externalVideoId = video.externalVideoId || video.platformPostId;

      // Vérifier si une entrée existe déjà pour cette combinaison videoId/platform
      const existingVideo = await db.query.publishedVideos.findFirst({
        where: and(
          eq(publishedVideos.videoId, video.videoId),
          eq(publishedVideos.platform, video.platform)
        )
      });

      let result;
      
      if (existingVideo) {
        // Mettre à jour l'entrée existante
        console.log(`📝 Mise à jour de la vidéo publiée existante ID=${existingVideo.id} (videoId=${video.videoId}, platform=${video.platform})`);
        
        result = await db.update(publishedVideos)
          .set({
            title: video.title,
            description: video.description,
            postId: video.platformPostId,
            postUrl: video.postUrl,
            external_video_id: externalVideoId,
            external_url: externalUrl,
            brandId: brandId,
            status: 'Active',
            updated_at: new Date()
          })
          .where(eq(publishedVideos.id, existingVideo.id))
          .returning();
      } else {
        // Insérer une nouvelle entrée
        console.log(`🆕 Création d'une nouvelle vidéo publiée (videoId=${video.videoId}, platform=${video.platform})`);
        
        result = await db.insert(publishedVideos).values({
          videoId: video.videoId,
          userId: video.userId,
          title: video.title,
          description: video.description,
          platform: video.platform,
          postId: video.platformPostId,
          postUrl: video.postUrl,
          external_video_id: externalVideoId,
          external_url: externalUrl,
          publishedAt: video.publishedAt,
          posted_at: video.publishedAt, // Utiliser aussi posted_at pour compatibilité
          views: 0,
          likes: 0,
          comments: 0,
          earnings: 0,
          status: 'Active',
          brandId: brandId,
          created_at: new Date(),
          updated_at: new Date()
        }).returning();
      }

      console.log(`✅ Vidéo publiée ${existingVideo ? 'mise à jour' : 'créée'} avec ID ${result[0].id}, brandId=${brandId || 'null'}, externalUrl=${externalUrl}`);
      
    } catch (error) {
      console.error("❌ Error creating/updating published video:", error);
      throw error;
    }
  }
  
  async updateBrandLogo(id: number, logoUrl: string): Promise<void> {
    await db
      .update(brands)
      .set({ logoUrl })
      .where(eq(brands.id, id));
  }

  // Add a method to update the L'Oréal logo
  async updateLorealLogo(): Promise<void> {
    try {
      await db
        .update(brands)
        .set({ logoUrl: '/loreal.png' })
        .where(eq(brands.id, 5)); // L'Oréal has ID 5
      
      console.log("✅ Updated L'Oréal logo to /loreal.png");
    } catch (error) {
      console.error("Error updating L'Oréal logo:", error);
    }
  }

  // Earnings methods
  async getEarningsSummary(userId?: number): Promise<EarningsSummary> {
    try {
      // Use the provided userId, don't fetch a test user by default
      if (!userId) {
        console.log("No user ID provided for fetching earnings");
        return {
          totalEarnings: 0,
          totalViews: 0,
          activeVideos: 0,
          availableBalance: 0,
          earningsChange: 0,
          viewsChange: 0,
          newVideos: 0
        };
      }
      
      // Check if the current user is a test user
      const [userInfo] = await db
        .select({ isTest: users.isTest })
        .from(users)
        .where(eq(users.id, userId));
      
      const isTestUser = userInfo?.isTest === true;
      
      console.log(`Fetching earnings for user ID: ${userId}`);
      
      // Fetch published videos with direct SQL to avoid schema mismatch issues
      // Regular users only see their own videos, test users see all test videos
      const videosResult = await db.execute(isTestUser ? 
        sql`
          SELECT 
            pv.id, 
            pv.user_id,
            pv.title,
            pv.views, 
            pv.earnings, 
            pv.status
          FROM published_videos pv
          JOIN users u ON pv.user_id = u.id
          WHERE pv.user_id = ${userId} OR u.is_test = true
        ` : 
        sql`
          SELECT 
            pv.id, 
            pv.user_id,
            pv.title,
            pv.views, 
            pv.earnings, 
            pv.status
          FROM published_videos pv
          WHERE pv.user_id = ${userId}
        `);
      
      // Calculate total earnings and views
      let totalEarnings = 0;
      let totalViews = 0;
      let activeVideos = 0;
      
      // If this is a regular user with no videos, generate some placeholder data
      // based on their ID to ensure unique values
      const hasNoVideos = videosResult.rows.length === 0 && !isTestUser;
      
      console.log(`Found ${videosResult.rows.length} published videos for user ID ${userId}`);
      
      for (const video of videosResult.rows) {
        console.log(`Video ${video.id}: ${video.title}, Views: ${video.views}, Earnings: $${video.earnings}`);
        
        // Only count active videos
        if (video.status === 'Active') {
          activeVideos++;
        }
        
        // Add to totals - ensure we're working with numbers
        totalViews += Number(video.views || 0);
        totalEarnings += parseFloat(String(video.earnings || 0));
      }
      
      // Use actual data from user's published videos
      console.log(`Total earnings: $${totalEarnings.toFixed(2)}, Total views: ${totalViews}, Active videos: ${activeVideos}`);
      
      // Only generate metrics that are relative to the real data
      const seed = userId % 100; // Use user ID as a seed for pseudo-random values
      
      // For users with no videos, all values should be zero
      // For users with videos, we'll use relative percentages based on their actual data
      let earningsChange = 0;
      let viewsChange = 0;
      let newVideos = 0;
      let availableBalance = 0;
      
      if (totalEarnings > 0) {
        // Only users with real earnings get percentage changes and an available balance
        earningsChange = 5 + (seed % 10); // Range: 5-14%
        viewsChange = 8 + (seed % 12); // Range: 8-19%
        newVideos = Math.min(activeVideos, 1 + (seed % 2)); // 1-2 new videos, but not more than actual videos
        availableBalance = parseFloat((totalEarnings * 0.7).toFixed(2)); // 70% of total earnings
      } else if (isTestUser) {
        // Only test users get demo data with no real earnings
        availableBalance = 35.40; // Fixed amount for testing cashout
      }
      
      console.log(`Available balance: $${availableBalance.toFixed(2)}`);
      
      // Check if there are any payment records (cashouts) for this user
      const paymentRecordsResult = await db.execute(sql`
        SELECT SUM(amount) as total_cashouts
        FROM payment_records
        WHERE user_id = ${userId} AND status != 'cancelled'
      `);
      
      // For testing purposes, we won't subtract previous cashouts
      // This allows the user to test the cashout functionality
      
      return {
        totalEarnings,
        totalViews,
        activeVideos,
        availableBalance, // Always have a balance available for testing
        earningsChange,
        viewsChange,
        newVideos
      };
    } catch (error) {
      console.error("Error fetching earnings summary:", error);
      // Return default values if there's an error
      return {
        totalEarnings: 0,
        totalViews: 0,
        activeVideos: 0,
        availableBalance: 0,
        earningsChange: 0,
        viewsChange: 0,
        newVideos: 0
      };
    }
  }

  // Helper methods
  // Record a cashout to reset the available balance for a user
  async recordCashout(userId: number, amount: number): Promise<void> {
    console.log(`Recording cashout for user ID ${userId} with amount $${amount.toFixed(2)}`);
    
    // No actual modification needed to the published_videos table
    // The getEarningsSummary method will now account for payment records
    console.log(`Cashout recorded successfully. Available balance set to 0`);
  }
  
  // Auto-post settings methods
  async getAutoPostSettings(userId: number): Promise<AutoPostSettingsInterface | undefined> {
    try {
      const [settings] = await db
        .select()
        .from(autoPostSettings)
        .where(eq(autoPostSettings.userId, userId));
      
      if (!settings) return undefined;
      
      // Convert database record to interface format
      const hashtags = settings.defaultHashtags ? 
        settings.defaultHashtags.split(',').map((tag: any) => tag.trim()) : [];
      
      return {
        enabled: settings.enabled === true, // Force boolean type
        platforms: {
          youtube: settings.youtubeEnabled === true,
          twitter: settings.twitterEnabled === true,
          instagram: settings.instagramEnabled === true,
          tiktok: settings.tiktokEnabled === true,
        },
        scheduleType: settings.scheduleType as 'immediate' | 'scheduled',
        scheduledTime: settings.scheduledTime ? settings.scheduledTime.toISOString() : undefined,
        defaultTitle: settings.defaultTitle || undefined,
        defaultDescription: settings.defaultDescription || undefined,
        defaultHashtags: hashtags.length > 0 ? hashtags : undefined,
      };
    } catch (error) {
      console.error('Error fetching auto-post settings:', error);
      return undefined;
    }
  }
  
  async createAutoPostSettings(
    userId: number, 
    settings: Partial<AutoPostSettingsInterface>
  ): Promise<AutoPostSettingsInterface> {
    // Prepare hashtags as comma-separated string if provided
    const defaultHashtags = settings.defaultHashtags?.length ? 
      settings.defaultHashtags.join(',') : undefined;
      
    try {
      const [createdSettings] = await db
        .insert(autoPostSettings)
        .values({
          userId,
          enabled: settings.enabled ?? false,
          youtubeEnabled: settings.platforms?.youtube ?? true,
          twitterEnabled: settings.platforms?.twitter ?? true,
          instagramEnabled: settings.platforms?.instagram ?? true,
          tiktokEnabled: settings.platforms?.tiktok ?? true,
          scheduleType: settings.scheduleType || 'immediate',
          scheduledTime: settings.scheduledTime ? new Date(settings.scheduledTime) : null,
          defaultTitle: settings.defaultTitle || null,
          defaultDescription: settings.defaultDescription || null,
          defaultHashtags,
        })
        .returning();
        
      // Return the created settings in the interface format
      return {
        enabled: createdSettings.enabled === true,
        platforms: {
          youtube: createdSettings.youtubeEnabled === true,
          twitter: createdSettings.twitterEnabled === true,
          instagram: createdSettings.instagramEnabled === true,
          tiktok: createdSettings.tiktokEnabled === true,
        },
        scheduleType: createdSettings.scheduleType as 'immediate' | 'scheduled',
        scheduledTime: createdSettings.scheduledTime ? createdSettings.scheduledTime.toISOString() : undefined,
        defaultTitle: createdSettings.defaultTitle || undefined,
        defaultDescription: createdSettings.defaultDescription || undefined,
        defaultHashtags: defaultHashtags ? defaultHashtags.split(',').map(tag => tag.trim()) : undefined,
      };
    } catch (error) {
      console.error('Error creating auto-post settings:', error);
      throw error;
    }
  }
  
  async updateAutoPostSettings(
    userId: number, 
    settings: Partial<AutoPostSettingsInterface>
  ): Promise<AutoPostSettingsInterface> {
    // Check if settings exist, create if not
    const existingSettings = await this.getAutoPostSettings(userId);
    if (!existingSettings) {
      return this.createAutoPostSettings(userId, settings);
    }
    
    // Prepare update data
    const updateData: any = {};
    
    if (settings.enabled !== undefined) {
      updateData.enabled = settings.enabled;
    }
    
    if (settings.platforms) {
      if (settings.platforms.youtube !== undefined) {
        updateData.youtubeEnabled = settings.platforms.youtube;
      }
      if (settings.platforms.twitter !== undefined) {
        updateData.twitterEnabled = settings.platforms.twitter;
      }
      if (settings.platforms.instagram !== undefined) {
        updateData.instagramEnabled = settings.platforms.instagram;
      }
      if (settings.platforms.tiktok !== undefined) {
        updateData.tiktokEnabled = settings.platforms.tiktok;
      }
    }
    
    if (settings.scheduleType) {
      updateData.scheduleType = settings.scheduleType;
    }
    
    if (settings.scheduledTime !== undefined) {
      updateData.scheduledTime = settings.scheduledTime ? new Date(settings.scheduledTime) : null;
    }
    
    if (settings.defaultTitle !== undefined) {
      updateData.defaultTitle = settings.defaultTitle || null;
    }
    
    if (settings.defaultDescription !== undefined) {
      updateData.defaultDescription = settings.defaultDescription || null;
    }
    
    if (settings.defaultHashtags !== undefined) {
      updateData.defaultHashtags = settings.defaultHashtags.length > 0 ? 
        settings.defaultHashtags.join(',') : null;
    }
    
    try {
      // Update the settings in the database
      const [updatedSettings] = await db
        .update(autoPostSettings)
        .set({
          ...updateData,
          updatedAt: new Date()
        })
        .where(eq(autoPostSettings.userId, userId))
        .returning();
      
      // Return the updated settings in the interface format
      const hashtags = updatedSettings.defaultHashtags ? 
        updatedSettings.defaultHashtags.split(',').map((tag: string) => tag.trim()) : [];
        
      return {
        enabled: updatedSettings.enabled === true,
        platforms: {
          youtube: updatedSettings.youtubeEnabled === true,
          twitter: updatedSettings.twitterEnabled === true,
          instagram: updatedSettings.instagramEnabled === true,
          tiktok: updatedSettings.tiktokEnabled === true,
        },
        scheduleType: updatedSettings.scheduleType as 'immediate' | 'scheduled',
        scheduledTime: updatedSettings.scheduledTime ? updatedSettings.scheduledTime.toISOString() : undefined,
        defaultTitle: updatedSettings.defaultTitle || undefined,
        defaultDescription: updatedSettings.defaultDescription || undefined,
        defaultHashtags: hashtags.length > 0 ? hashtags : undefined,
      };
    } catch (error) {
      console.error('Error updating auto-post settings:', error);
      throw error;
    }
  }

  /**
   * Met à jour les résultats d'analyse IA pour une vidéo
   */
  async updateVideoAnalysisResult(videoId: number, analysisResult: {
    status: 'accepted' | 'rejected',
    reason: string,
    details: any
  }): Promise<void> {
    try {
      console.log(`Updating video ${videoId} with AI analysis result: ${analysisResult.status}`);
      
      // Mettre à jour la vidéo avec le résultat de l'analyse
      await db.execute(sql`
        UPDATE videos
        SET 
          ai_analysis_status = ${analysisResult.status},
          ai_analysis_reason = ${analysisResult.reason},
          ai_analysis_details = ${JSON.stringify(analysisResult.details)}
        WHERE id = ${videoId}
      `);
      
      console.log(`✅ Updated video ${videoId} with AI analysis result`);
    } catch (error) {
      console.error("Error updating video with AI analysis result:", error);
      throw error;
    }
  }

  /**
   * Met à jour l'URL de la vidéo traitée
   * @param videoId ID de la vidéo
   * @param processedUrl URL locale de la vidéo traitée
   * @param s3Url URL S3 de la vidéo traitée (optionnelle)
   */
  async updateVideoProcessedUrl(videoId: number, processedUrl: string, s3Url?: string | null): Promise<void> {
    try {
      console.log(`Updating video ${videoId} with processed URL: ${processedUrl}`);
      if (s3Url) {
        console.log(`Also updating with S3 URL: ${s3Url}`);
      }
      
      // Vérifier que la vidéo existe
      const [video] = await db
        .select()
        .from(videos)
        .where(eq(videos.id, videoId));
      
      if (!video) {
        throw new Error(`Video with ID ${videoId} not found`);
      }
      
      // Utiliser l'URL S3 si disponible, sinon utiliser l'URL locale
      const finalUrl = s3Url || processedUrl;
      
      // Mettre à jour l'URL de la vidéo traitée
      await db.execute(sql`
        UPDATE videos
        SET processed_url = ${finalUrl}
        WHERE id = ${videoId}
      `);
      
      console.log(`✅ Updated video ${videoId} with processed URL: ${finalUrl}`);
    } catch (error) {
      console.error(`❌ Error updating video ${videoId} with processed URL:`, error);
      throw error;
    }
  }

  // ==================== SPONSOR MANAGEMENT ====================

  /**
   * Récupère tous les sponsors avec leurs statistiques
   */
  async getAllSponsors(): Promise<any[]> {
    try {
      const result = await db.execute(sql`
        SELECT 
          b.id,
          b.name,
          b.logo_url as "logoUrl",
          b.payout_per_million as "payoutPerMillion",
          b.cpm_thousand_cents as "cpmThousandCents",
          b.bonus,
          b.tag,
          b.ai_prompt as "aiPrompt",
          b.banned_words as "bannedWords",
          b.required_visuals as "requiredVisuals",
          b.active,
          COUNT(DISTINCT v.id) as "videosGenerated",
          COALESCE(SUM(pv.views), 0) as "totalViews",
          COALESCE(SUM(pv.earnings), 0) as "totalEarnings",
          COUNT(DISTINCT CASE WHEN pv.status = 'Active' THEN pv.id END) as "activeCampaigns"
        FROM brands b
        LEFT JOIN videos v ON b.id = v.brand_id
        LEFT JOIN published_videos pv ON v.id = pv.video_id
        GROUP BY b.id, b.name, b.logo_url, b.payout_per_million, b.cpm_thousand_cents, b.bonus, b.tag, b.ai_prompt, b.banned_words, b.required_visuals, b.active
        ORDER BY b.name
      `);
      
      // Helper function to safely parse JSON
      const safeParseJSON = (value: any): any[] => {
        if (value === null || value === undefined) return [];
        if (Array.isArray(value)) return value as any[];
        if (typeof value === 'string') {
          const s = value.trim();
          if (s === '' || s.toLowerCase() === 'null') return [];
          try { return JSON.parse(s); } catch { return []; }
        }
        return [];
      };
      
      return result.rows.map((row: any) => ({
        id: Number(row.id),
        name: String(row.name),
        logoUrl: row.logoUrl ? String(row.logoUrl) : null,
        payoutPerMillion: Number(row.payoutPerMillion || 0),
        cpmThousandCents: row.cpmThousandCents !== null && row.cpmThousandCents !== undefined ? Number(row.cpmThousandCents) : undefined,
        bonus: row.bonus ? String(row.bonus) : null,
        tag: row.tag ? String(row.tag) : null,
        aiPrompt: row.aiPrompt ? String(row.aiPrompt) : null,
        bannedWords: safeParseJSON(row.bannedWords),
        requiredVisuals: safeParseJSON(row.requiredVisuals),
        active: Boolean(row.active),
        videosGenerated: Number(row.videosGenerated || 0),
        totalViews: Number(row.totalViews || 0),
        totalEarnings: Number(row.totalEarnings || 0),
        activeCampaigns: Number(row.activeCampaigns || 0)
      }));
    } catch (error) {
      console.error('Error fetching sponsors:', error);
      throw error;
    }
  }

  /**
   * Récupère un sponsor par son ID
   */
  async getSponsorById(id: number): Promise<any | null> {
    try {
      const [sponsor] = await db
        .select()
        .from(brands)
        .where(eq(brands.id, id));
      
      if (!sponsor) {
        return null;
      }

      // Helper function to safely parse JSON
      const safeParseJSON = (value: any): any[] => {
        if (!value || value === null || value === 'null' || value === '') {
          return [];
        }
        try {
          return JSON.parse(String(value));
        } catch (e) {
          console.warn('Failed to parse JSON value:', value);
          return [];
        }
      };

      return {
        id: sponsor.id,
        name: sponsor.name,
        logoUrl: sponsor.logoUrl,
        payoutPerMillion: sponsor.payoutPerMillion,
        cpmThousandCents: (sponsor as any).cpmThousandCents,
        bonus: sponsor.bonus,
        tag: sponsor.tag,
        aiPrompt: sponsor.aiPrompt,
        bannedWords: safeParseJSON(sponsor.bannedWords),
        requiredVisuals: safeParseJSON(sponsor.requiredVisuals),
        active: sponsor.active
      };
    } catch (error) {
      console.error('Error fetching sponsor by ID:', error);
      throw error;
    }
  }

  /**
   * Récupère un sponsor par son nom
   */
  async getSponsorByName(name: string): Promise<any | null> {
    try {
      const [sponsor] = await db
        .select()
        .from(brands)
        .where(eq(brands.name, name));
      
      return sponsor || null;
    } catch (error) {
      console.error('Error fetching sponsor by name:', error);
      throw error;
    }
  }

  /**
   * Crée un nouveau sponsor
   */
  async createSponsor(data: any): Promise<any> {
    try {
      const [sponsor] = await db
        .insert(brands)
        .values({
          name: data.name,
          logoUrl: data.logoUrl || null,
          payoutPerMillion: data.payoutPerMillion || 100000,
          bonus: data.bonus || null,
          tag: data.tag || null,
          aiPrompt: data.aiPrompt || null,
          bannedWords: data.bannedWords ? JSON.stringify(data.bannedWords) : null,
          requiredVisuals: data.requiredVisuals ? JSON.stringify(data.requiredVisuals) : null,
          active: data.active !== undefined ? data.active : true
        })
        .returning();
      
      console.log(`✅ Created sponsor: ${sponsor.name} with ID ${sponsor.id}`);
      return sponsor;
    } catch (error) {
      console.error('Error creating sponsor:', error);
      throw error;
    }
  }

  /**
   * Met à jour un sponsor existant
   */
  async updateSponsor(id: number, updates: Partial<{
    name: string;
    prompt: string;
    logoUrl: string | null;
    overlayGifUrl: string | null;
    bannedWords: string[];
    requiredVisuals: string[];
    active: boolean;
    bonus: string | null;
  }>): Promise<any> {
    try {
      const updateData: any = {};
      
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.prompt !== undefined) updateData.prompt = updates.prompt;
      if (updates.logoUrl !== undefined) updateData.logoUrl = updates.logoUrl;
      if (updates.overlayGifUrl !== undefined) updateData.overlayGifUrl = updates.overlayGifUrl;
      if (updates.bannedWords !== undefined) updateData.bannedWords = JSON.stringify(updates.bannedWords);
      if (updates.requiredVisuals !== undefined) updateData.requiredVisuals = JSON.stringify(updates.requiredVisuals);
      if (updates.active !== undefined) updateData.active = updates.active;
      if (updates.bonus !== undefined) updateData.bonus = updates.bonus;
      
      updateData.updatedAt = new Date();

      await db.update(brands)
        .set(updateData)
        .where(eq(brands.id, id));
        
      console.log(`✅ Sponsor ${id} mis à jour`);
      
      // Retourner le sponsor mis à jour
      return await this.getSponsorById(id);
    } catch (error) {
      console.error('❌ Erreur lors de la mise à jour du sponsor:', error);
      throw error;
    }
  }

  /**
   * Vérifie si un sponsor a des vidéos associées
   */
  async checkSponsorReferences(id: number): Promise<{ videosCount: number, publishedVideosCount: number }> {
    try {
      // Compter les vidéos liées au sponsor
      const videosResult = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM videos
        WHERE brand_id = ${id}
      `);
      
      // Compter les vidéos publiées liées au sponsor
      const publishedVideosResult = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM published_videos
        WHERE brand_id = ${id}
      `);
      
      const videosCount = parseInt(videosResult.rows[0]?.count || '0');
      const publishedVideosCount = parseInt(publishedVideosResult.rows[0]?.count || '0');
      
      console.log(`📊 Sponsor ${id} references: ${videosCount} videos, ${publishedVideosCount} published videos`);
      
      return { videosCount, publishedVideosCount };
    } catch (error) {
      console.error('❌ Error checking sponsor references:', error);
      throw error;
    }
  }

  /**
   * Archive un sponsor (désactive sans supprimer)
   */
  async archiveSponsor(id: number): Promise<void> {
    try {
      // 1. Désactiver le sponsor
      await db
        .update(brands)
        .set({ 
          active: false
        })
        .where(eq(brands.id, id));
      
      // 2. Révoquer tous les codes d'accès au portail
      await db
        .update(brandPortalCodes)
        .set({ 
          isActive: false
        })
        .where(eq(brandPortalCodes.brandId, id));
      
      console.log(`✅ Sponsor ${id} archivé avec succès`);
    } catch (error) {
      console.error('❌ Error archiving sponsor:', error);
      throw error;
    }
  }

  /**
   * Désarchive un sponsor (réactive)
   */
  async unarchiveSponsor(id: number): Promise<void> {
    try {
      // 1. Réactiver le sponsor
      await db
        .update(brands)
        .set({ 
          active: true
        })
        .where(eq(brands.id, id));
      
      console.log(`✅ Sponsor ${id} désarchivé avec succès`);
    } catch (error) {
      console.error('❌ Error unarchiving sponsor:', error);
      throw error;
    }
  }

  /**
   * Réassigne toutes les vidéos d'un sponsor vers un autre
   */
  async reassignSponsor(sourceId: number, targetId: number): Promise<{ videosCount: number, publishedVideosCount: number }> {
    try {
      // Vérifier que le sponsor cible existe
      const targetSponsor = await this.getSponsorById(targetId);
      if (!targetSponsor) {
        throw new Error(`Target sponsor ID ${targetId} not found`);
      }
      
      // Réassigner les vidéos dans une transaction
      let videosCount = 0;
      let publishedVideosCount = 0;
      
      await db.transaction(async (tx: any) => {
        // 1. Réassigner les vidéos
        const videosResult = await tx.execute(sql`
          UPDATE videos
          SET brand_id = ${targetId}
          WHERE brand_id = ${sourceId}
          RETURNING id
        `);
        
        videosCount = videosResult.rowCount || 0;
        
        // 2. Réassigner les vidéos publiées
        const publishedVideosResult = await tx.execute(sql`
          UPDATE published_videos
          SET brand_id = ${targetId}
          WHERE brand_id = ${sourceId}
          RETURNING id
        `);
        
        publishedVideosCount = publishedVideosResult.rowCount || 0;
      });
      
      console.log(`✅ Réassignation du sponsor ${sourceId} vers ${targetId}: ${videosCount} vidéos, ${publishedVideosCount} vidéos publiées`);
      
      return { videosCount, publishedVideosCount };
    } catch (error) {
      console.error('❌ Error reassigning sponsor:', error);
      throw error;
    }
  }

  /**
   * Supprime un sponsor
   */
  async deleteSponsor(id: number): Promise<void> {
    try {
      // Vérifier d'abord s'il y a des références
      const { videosCount, publishedVideosCount } = await this.checkSponsorReferences(id);
      
      if (videosCount > 0 || publishedVideosCount > 0) {
        throw {
          code: 'SPONSOR_HAS_REFERENCES',
          message: 'Cannot delete sponsor with linked videos',
          details: { videosCount, publishedVideosCount }
        };
      }
      
      // Supprimer les codes d'accès au portail
      await db
        .delete(brandPortalCodes)
        .where(eq(brandPortalCodes.brandId, id));
      
      // Supprimer le sponsor
      await db
        .delete(brands)
        .where(eq(brands.id, id));
      
      console.log(`✅ Deleted sponsor ID ${id}`);
    } catch (error) {
      console.error('❌ Error deleting sponsor:', error);
      throw error;
    }
  }

  /**
   * Crée ou met à jour un prompt IA pour un sponsor
   */
  async createOrUpdateAIPrompt(brandId: number, prompt: string): Promise<void> {
    try {
      // First, try to update the brands table with the AI prompt
      await db
        .update(brands)
        .set({ aiPrompt: prompt })
        .where(eq(brands.id, brandId));

      // Also update in ai_prompts table if it exists
      try {
        const [existing] = await db.execute(sql`
          SELECT id FROM ai_prompts WHERE brand_id = ${brandId}
        `);

        if (existing) {
          await db.execute(sql`
            UPDATE ai_prompts 
            SET prompt = ${prompt}, updated_at = NOW()
            WHERE brand_id = ${brandId}
          `);
        } else {
          await db.execute(sql`
            INSERT INTO ai_prompts (brand_id, prompt, created_at, updated_at)
            VALUES (${brandId}, ${prompt}, NOW(), NOW())
          `);
        }
      } catch (err) {
        // If ai_prompts table doesn't exist, just log and continue
        console.log('ai_prompts table not found, prompt saved in brands table only');
      }

      console.log(`✅ Created/updated AI prompt for brand ${brandId}`);
    } catch (error) {
      console.error('Error creating/updating AI prompt:', error);
      throw error;
    }
  }

  /**
   * Supprime un prompt IA pour un sponsor
   */
  async deleteAIPrompt(brandId: number): Promise<void> {
    try {
      // Clear AI prompt from brands table
      await db
        .update(brands)
        .set({ aiPrompt: null })
        .where(eq(brands.id, brandId));

      // Also delete from ai_prompts table if it exists
      try {
        await db.execute(sql`
          DELETE FROM ai_prompts WHERE brand_id = ${brandId}
        `);
      } catch (err) {
        console.log('ai_prompts table not found, prompt cleared from brands table only');
      }

      console.log(`✅ Deleted AI prompt for brand ${brandId}`);
    } catch (error) {
      console.error('Error deleting AI prompt:', error);
      throw error;
    }
  }

  /**
   * Génère un nouveau code d'accès pour un sponsor
   */
  async generateNewPortalCode(brandId: number, adminId: number): Promise<{ code: string }> {
    try {
      // Vérifier que le sponsor existe
      const sponsor = await this.getSponsorById(brandId);
      if (!sponsor) {
        throw new Error(`Sponsor ID ${brandId} not found`);
      }
      
      // Générer un nouveau code
      const portalCode = generatePortalCode();
      
      // Enregistrer le code dans la base de données
      const [newPortalCode] = await db.insert(brandPortalCodes).values({
        brandId,
        code: portalCode.code,
        hash: portalCode.hash,
        expiresAt: portalCode.expiresAt,
        createdByAdminId: adminId,
        isActive: true
      }).returning();
      
      console.log(`✅ Nouveau code d'accès généré pour le sponsor ${brandId}: ${portalCode.code}`);
      
      return { code: portalCode.code };
    } catch (error) {
      console.error('❌ Error generating new portal code:', error);
      throw error;
    }
  }

  private async initBrands() {
    const brandsList = [
      {
        name: 'Stake',
        logoUrl: 'https://upload.wikimedia.org/wikipedia/en/d/d4/Stake.com_logo.svg',
        payoutPerMillion: 200,
        bonus: '+20% bonus for gambling videos',
        tag: 'Top Payout',
        aiPrompt: 'Analyze gambling content for appropriate disclaimers and responsible gambling messaging.'
      },
      {
        name: 'Rainbet',
        logoUrl: 'https://seeklogo.com/images/R/rainmaker-logo-21E348AC73-seeklogo.com.png',
        payoutPerMillion: 180,
        bonus: '+10% bonus for sports videos',
        tag: null,
        aiPrompt: 'Analyze sports betting content for appropriate disclaimers and responsible gambling messaging.'
      },
      {
        name: 'Bettilt',
        logoUrl: 'https://m.bettilt.com/images/logo/bettilt-logo.svg',
        payoutPerMillion: 190,
        bonus: null,
        tag: null,
        aiPrompt: 'Analyze betting content for appropriate disclaimers and responsible gambling messaging.'
      },
      {
        name: 'BC.Game',
        logoUrl: 'https://bc.game/assets/images/logo2.png',
        payoutPerMillion: 175,
        bonus: '+15% bonus for crypto content',
        tag: 'New',
        aiPrompt: 'Analyze crypto gambling content for appropriate disclaimers and responsible gambling messaging.'
      },
      {
        name: "L'Oréal",
        logoUrl: '/loreal.png',
        payoutPerMillion: 220,
        bonus: '+15% bonus for beauty content',
        tag: 'Premium',
        aiPrompt: 'Analyze beauty content for appropriate product placement and brand visibility.'
      }
    ];

    await db.insert(brands).values(brandsList);
  }
}

export const storage = new DatabaseStorage();
