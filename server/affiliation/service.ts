import { db } from '../db.js';
import { sql } from 'drizzle-orm';
import { 
  users, 
  affiliationStats, 
  referralEarnings, 
  publishedVideos 
} from '../../shared/schema.js';
import { eq, and, desc, sum, isNull } from 'drizzle-orm';
import crypto from 'crypto';

/**
 * Service for managing the affiliate program
 */
export class AffiliationService {
  // Commission rate for affiliate earnings (5% of referred user's earnings)
  private static readonly COMMISSION_RATE = 0.05;
  private static readonly CODE_LENGTH = 8;

  /**
   * Generate a random affiliate code
   */
  private static generateRandomCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < this.CODE_LENGTH; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }
  
  /**
   * Get affiliate statistics for a user
   */
  public static async getAffiliationStats(userId: number): Promise<any> {
    try {
      // Get user's affiliation stats
      let [stats] = await db.select().from(affiliationStats)
        .where(eq(affiliationStats.userId, userId));
      
      // If no stats exist yet, create a new entry
      if (!stats) {
        [stats] = await db.insert(affiliationStats)
          .values({
            userId,
            totalReferrals: 0,
            activeReferrals: 0,
            totalEarnings: 0,
            pendingEarnings: 0,
            lastEarningsUpdate: new Date()
          })
          .returning();
      }
      
      // Get referred users count
      const referredUsersResult = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM users
        WHERE referred_by_id = ${userId}
      `);
      
      const totalReferrals = Number(referredUsersResult[0]?.count || 0);
      
      // Get active referred users count (users who have published videos)
      const activeReferredUsersResult = await db.execute(sql`
        SELECT COUNT(DISTINCT user_id) as count
        FROM published_videos
        WHERE user_id IN (
          SELECT id FROM users WHERE referred_by_id = ${userId}
        )
      `);
      
      const activeReferrals = Number(activeReferredUsersResult[0]?.count || 0);
      
      // Get recent referral earnings
      const recentEarnings = await db.select({
        id: referralEarnings.id,
        referredUsername: users.username,
        amount: referralEarnings.amount,
        status: referralEarnings.status,
        createdAt: referralEarnings.createdAt
      })
      .from(referralEarnings)
      .innerJoin(users, eq(referralEarnings.referredId, users.id))
      .where(eq(referralEarnings.affiliateId, userId))
      .orderBy(desc(referralEarnings.createdAt))
      .limit(5);
      
      // Format the stats for response
      return {
        userId,
        totalReferrals,
        activeReferrals,
        totalEarnings: stats.totalEarnings || 0,
        pendingEarnings: stats.pendingEarnings || 0,
        lastUpdate: stats.lastEarningsUpdate?.toISOString() || new Date().toISOString(),
        recentEarnings: recentEarnings.map((earning: any) => ({
          id: earning.id,
          referredUsername: earning.referredUsername,
          amount: earning.amount,
          status: earning.status,
          createdAt: earning.createdAt?.toISOString() || new Date().toISOString()
        }))
      };
    } catch (error) {
      console.error('Error fetching affiliation stats:', error);
      throw new Error('Failed to fetch affiliation stats');
    }
  }
  
  /**
   * Generate/get a referral code for a user
   */
  public static async generateReferralCode(userId: number): Promise<string> {
    try {
      // Check if user already has a referral code
      const [user] = await db.select({ referralCode: users.referralCode })
        .from(users)
        .where(eq(users.id, userId));
      
      if (user && user.referralCode) {
        return user.referralCode;
      }
      
      // Generate a unique referral code
      let referralCode = '';
      let isUnique = false;
      
      // Keep trying until we get a unique code
      while (!isUnique) {
        referralCode = this.generateRandomCode();
        
        // Check if it's unique
        const [existingUser] = await db.select({ id: users.id })
          .from(users)
          .where(eq(users.referralCode, referralCode));
        
        isUnique = !existingUser;
      }
      
      // Save the referral code to the user
      await db.update(users)
        .set({ referralCode })
        .where(eq(users.id, userId));
      
      return referralCode;
    } catch (error) {
      console.error('Error generating referral code:', error);
      throw new Error('Failed to generate referral code');
    }
  }
  
  /**
   * Get a referral link for a user
   */
  public static async getReferralLink(userId: number, baseUrl: string): Promise<string> {
    try {
      const referralCode = await this.generateReferralCode(userId);
      return `${baseUrl}/register?ref=${referralCode}`;
    } catch (error) {
      console.error('Error generating referral link:', error);
      throw new Error('Failed to generate referral link');
    }
  }
  
  /**
   * Register a referral for a new user
   */
  public static async registerReferral(userId: number, referralCode: string): Promise<boolean> {
    try {
      // Find the affiliate user by referral code
      const [affiliate] = await db.select({ id: users.id })
        .from(users)
        .where(eq(users.referralCode, referralCode));
      
      if (!affiliate) {
        return false; // Invalid referral code
      }
      
      // Make sure we're not referring ourselves
      if (affiliate.id === userId) {
        return false; // Can't refer yourself
      }
      
      // Make sure the user hasn't already been referred
      const [user] = await db.select({ referredById: users.referredById })
        .from(users)
        .where(eq(users.id, userId));
      
      if (user && user.referredById) {
        return false; // User already has a referrer
      }
      
      // Update the user with the referrer ID and timestamp
      await db.update(users)
        .set({
          referredById: affiliate.id,
          referralRegisteredAt: new Date()
        })
        .where(eq(users.id, userId));
      
      // Update the affiliate's stats (increment total referrals)
      await this.incrementAffiliateStats(affiliate.id);
      
      return true;
    } catch (error) {
      console.error('Error registering referral:', error);
      return false;
    }
  }
  
  /**
   * Increment an affiliate's total referrals count
   */
  private static async incrementAffiliateStats(affiliateId: number): Promise<void> {
    try {
      // Check if stats record exists
      const [existingStats] = await db.select().from(affiliationStats)
        .where(eq(affiliationStats.userId, affiliateId));
      
      if (existingStats) {
        // Update existing stats
        await db.update(affiliationStats)
          .set({
            totalReferrals: (existingStats.totalReferrals || 0) + 1,
            lastEarningsUpdate: new Date()
          })
          .where(eq(affiliationStats.userId, affiliateId));
      } else {
        // Create new stats record
        await db.insert(affiliationStats)
          .values({
            userId: affiliateId,
            totalReferrals: 1,
            activeReferrals: 0,
            totalEarnings: 0,
            pendingEarnings: 0,
            lastEarningsUpdate: new Date()
          });
      }
    } catch (error) {
      console.error('Error incrementing affiliate stats:', error);
    }
  }
  
  /**
   * Process referral earnings when a referred user earns money
   */
  public static async processReferralEarnings(
    userId: number,
    publishedVideoId: number,
    newEarnings: number
  ): Promise<void> {
    try {
      // Check if the user has a referrer
      const [user] = await db.select({ referredById: users.referredById })
        .from(users)
        .where(eq(users.id, userId));
      
      if (!user || !user.referredById) {
        return; // User doesn't have a referrer
      }
      
      const affiliateId = user.referredById;
      
      // Calculate commission amount (5% of newEarnings)
      const commissionAmount = newEarnings * this.COMMISSION_RATE;
      
      // Save the referral earnings record
      await db.insert(referralEarnings)
        .values({
          affiliateId,
          referredId: userId,
          publishedVideoId,
          amount: commissionAmount,
          status: 'pending',
          createdAt: new Date()
        });
      
      // Update the affiliate's stats
      await this.updateAffiliateEarnings(affiliateId, commissionAmount);
      
      // Update the active referrals count if this is the user's first video
      await this.updateActiveReferralsCount(affiliateId, userId);
    } catch (error) {
      console.error('Error processing referral earnings:', error);
    }
  }
  
  /**
   * Update an affiliate's earnings stats
   */
  private static async updateAffiliateEarnings(affiliateId: number, amount: number): Promise<void> {
    try {
      // Check if stats record exists
      const [existingStats] = await db.select().from(affiliationStats)
        .where(eq(affiliationStats.userId, affiliateId));
      
      if (existingStats) {
        // Update existing stats
        await db.update(affiliationStats)
          .set({
            totalEarnings: (existingStats.totalEarnings || 0) + amount,
            pendingEarnings: (existingStats.pendingEarnings || 0) + amount,
            lastEarningsUpdate: new Date()
          })
          .where(eq(affiliationStats.userId, affiliateId));
      } else {
        // Create new stats record
        await db.insert(affiliationStats)
          .values({
            userId: affiliateId,
            totalReferrals: 1, // We know they have at least one referral
            activeReferrals: 1, // We know they have at least one active referral (this user)
            totalEarnings: amount,
            pendingEarnings: amount,
            lastEarningsUpdate: new Date()
          });
      }
    } catch (error) {
      console.error('Error updating affiliate earnings:', error);
    }
  }
  
  /**
   * Update the active referrals count for an affiliate
   */
  private static async updateActiveReferralsCount(affiliateId: number, userId: number): Promise<void> {
    try {
      // Check if this is the user's first video
      const videoCountResult = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM published_videos
        WHERE user_id = ${userId}
      `);
      
      // If this is their first video, increment the active referrals count
      if (Number(videoCountResult[0]?.count || 0) === 1) {
        await db.update(affiliationStats)
          .set({
            activeReferrals: sql`active_referrals + 1`,
            lastEarningsUpdate: new Date()
          })
          .where(eq(affiliationStats.userId, affiliateId));
      }
    } catch (error) {
      console.error('Error updating active referrals count:', error);
    }
  }
}