import { db } from '../db.js';
import { users, creatorCategories, connectedAccounts } from '../../shared/schema.js';
import { eq, and, inArray, sql } from 'drizzle-orm';
import { SocialData, PendingCreator } from '../../shared/schema.js';
import { IStorage } from '../storage.js';

export class CreatorValidationService {
  private storage: IStorage;

  constructor(storage: IStorage) {
    this.storage = storage;
  }

  /**
   * Récupère les données sociales d'un utilisateur à partir des API de plateformes
   * et les stocke dans la base de données
   */
  async fetchAndStoreSocialData(userId: number): Promise<Record<string, SocialData>> {
    try {
      // Récupérer les comptes connectés de l'utilisateur
      const userAccounts = await db
        .select()
        .from(connectedAccounts)
        .where(eq(connectedAccounts.userId, userId));

      const socialData: Record<string, SocialData> = {};

      // Pour chaque compte connecté, récupérer les données sociales
      for (const account of userAccounts) {
        const platform = account.platform;
        const profileData = account.profileData as any;

        if (!profileData) continue;

        // Traiter les données selon la plateforme
        switch (platform) {
          case 'youtube':
            if (profileData.channel) {
              socialData.youtube = {
                username: profileData.channel.title || profileData.channel.customUrl || '',
                platformId: profileData.channel.id || '',
                followers: parseInt(profileData.channel.subscriberCount || '0', 10),
                profileUrl: `https://youtube.com/channel/${profileData.channel.id}`,
                thumbnails: profileData.channel.thumbnails ? 
                  [profileData.channel.thumbnails.high?.url, profileData.channel.thumbnails.medium?.url].filter(Boolean) : [],
                lastUpdated: new Date().toISOString()
              };
            }
            break;
          case 'tiktok':
            if (profileData.user) {
              socialData.tiktok = {
                username: profileData.user.display_name || profileData.user.username || '',
                platformId: profileData.user.open_id || '',
                followers: parseInt(profileData.user.follower_count || '0', 10),
                profileUrl: `https://tiktok.com/@${profileData.user.username}`,
                thumbnails: profileData.user.avatar_url ? [profileData.user.avatar_url] : [],
                lastUpdated: new Date().toISOString()
              };
            }
            break;
          case 'facebook':
            if (profileData.user) {
              socialData.facebook = {
                username: profileData.user.name || '',
                platformId: profileData.user.id || '',
                followers: parseInt(profileData.user.followers || '0', 10),
                profileUrl: `https://facebook.com/${profileData.user.id}`,
                thumbnails: profileData.user.picture ? [profileData.user.picture.data?.url].filter(Boolean) : [],
                lastUpdated: new Date().toISOString()
              };
            }
            break;
          // Autres plateformes à ajouter au besoin
        }
      }

      // Stocker les données sociales dans la base de données
      if (Object.keys(socialData).length > 0) {
        await db
          .update(users)
          .set({ socialData })
          .where(eq(users.id, userId));
      }

      return socialData;
    } catch (error) {
      console.error('Error fetching social data:', error);
      throw error;
    }
  }

  /**
   * Récupère le statut de validation d'un utilisateur
   */
  async getUserValidationStatus(userId: number): Promise<{
    isApproved: boolean;
    approvalStatus: string;
    approvedCategory?: string | null;
    rejectionReason?: string | null;
    approvedAt?: Date | null;
  }> {
    try {
      const user = await db
        .select({
          isApproved: users.isApproved,
          approvalStatus: users.approvalStatus,
          approvedCategory: users.approvedCategory,
          rejectionReason: users.rejectionReason,
          approvedAt: users.approvedAt
        })
        .from(users)
        .where(eq(users.id, userId))
        .then((rows: any) => rows[0]);

      if (!user) {
        throw new Error('User not found');
      }

      // Assurer que isApproved est un booléen
      return {
        ...user,
        isApproved: Boolean(user.isApproved),
        approvalStatus: user.approvalStatus || 'pending'
      };
    } catch (error) {
      console.error('Error getting user validation status:', error);
      throw error;
    }
  }

  /**
   * Récupère la liste des créateurs en attente de validation
   */
  async getPendingCreators(): Promise<PendingCreator[]> {
    try {
      const pendingUsers = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          displayName: users.displayName,
          profilePicture: users.profilePicture,
          createdAt: users.createdAt,
          socialData: users.socialData
        })
        .from(users)
        .where(eq(users.approvalStatus, 'pending'));

      // Récupérer les plateformes connectées pour chaque utilisateur
      const result: PendingCreator[] = [];
      
      for (const user of pendingUsers) {
        const connectedPlatformsResult = await db
          .select({ platform: connectedAccounts.platform })
          .from(connectedAccounts)
          .where(eq(connectedAccounts.userId, user.id));
        
        const connectedPlatforms = connectedPlatformsResult.map((p: any) => p.platform);
        
        result.push({
          id: user.id,
          username: user.username,
          email: user.email,
          displayName: user.displayName || undefined,
          profilePicture: user.profilePicture || undefined,
          createdAt: user.createdAt ? user.createdAt.toISOString() : new Date().toISOString(),
          socialData: user.socialData as Record<string, SocialData> || {},
          connectedPlatforms
        });
      }

      return result;
    } catch (error) {
      console.error('Error getting pending creators:', error);
      throw error;
    }
  }

  /**
   * Approuve un créateur avec une catégorie spécifique
   */
  async approveCreator(userId: number, category: string, adminId: number): Promise<void> {
    try {
      await db
        .update(users)
        .set({
          isApproved: true,
          approvalStatus: 'approved',
          approvedCategory: category,
          approvedAt: new Date(),
          approvedByAdminId: adminId
        })
        .where(eq(users.id, userId));
    } catch (error) {
      console.error('Error approving creator:', error);
      throw error;
    }
  }

  /**
   * Rejette un créateur avec une raison spécifique
   */
  async rejectCreator(userId: number, reason: string, adminId: number): Promise<void> {
    try {
      await db
        .update(users)
        .set({
          isApproved: false,
          approvalStatus: 'rejected',
          rejectionReason: reason,
          approvedAt: new Date(),
          approvedByAdminId: adminId
        })
        .where(eq(users.id, userId));
    } catch (error) {
      console.error('Error rejecting creator:', error);
      throw error;
    }
  }

  /**
   * Récupère toutes les catégories de créateurs
   */
  async getCreatorCategories(): Promise<typeof creatorCategories.$inferSelect[]> {
    try {
      return await db
        .select()
        .from(creatorCategories);
    } catch (error) {
      console.error('Error getting creator categories:', error);
      throw error;
    }
  }

  /**
   * Ajoute une nouvelle catégorie de créateurs
   */
  async addCreatorCategory(name: string, description: string): Promise<typeof creatorCategories.$inferSelect> {
    try {
      const [category] = await db
        .insert(creatorCategories)
        .values({
          name,
          description,
          updatedAt: new Date()
        })
        .returning();
      
      return category;
    } catch (error) {
      console.error('Error adding creator category:', error);
      throw error;
    }
  }
} 