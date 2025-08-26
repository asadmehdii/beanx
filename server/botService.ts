import { db } from './db.js';
import { sql } from 'drizzle-orm';
import { botSettings, botExecutionLogs, publishedVideos, brands, referralEarnings } from '../shared/schema.js';

/**
 * The bot service handles automated tasks like refreshing video view counts,
 * updating earnings, and processing referral fees.
 * 
 * This service is designed to run either on a scheduled interval or triggered manually.
 */
export class BotService {
  private static instance: BotService;
  private isRunning: boolean = false;
  private lastRunId: number | null = null;
  private intervalId: NodeJS.Timeout | null = null;

  private constructor() {}

  /**
   * Get the singleton instance of the BotService
   */
  public static getInstance(): BotService {
    if (!BotService.instance) {
      BotService.instance = new BotService();
    }
    return BotService.instance;
  }

  /**
   * Initialize the bot service - check settings and start scheduled runs if active
   */
  public async initialize(): Promise<void> {
    try {
      // Vérifier si la table bot_settings existe
      const tableExists = await this.checkTableExists('bot_settings');
      
      if (!tableExists) {
        console.log('Bot settings table does not exist yet. Creating...');
        await this.createBotSettingsTable();
        return;
      }
      
      const [settings] = await db.select().from(botSettings).limit(1);
      
      if (!settings) {
        // Create default settings if none exist
        await db.insert(botSettings).values({
          isActive: true,
          refreshInterval: 3600, // 1 hour in seconds
        });
      } else if (settings.isActive && settings.refreshInterval) {
        this.startScheduledRuns(settings.refreshInterval);
      }
      
      console.log('Bot service initialized successfully');
    } catch (error) {
      console.error('Error initializing bot service:', error);
    }
  }

  /**
   * Check if a table exists in the database
   */
  private async checkTableExists(tableName: string): Promise<boolean> {
    try {
      const result = await db.execute(sql`
        SELECT EXISTS (
          SELECT 1 
          FROM information_schema.tables 
          WHERE table_name = ${tableName}
        );
      `);
      
      return result.rows && result.rows[0] ? result.rows[0].exists : false;
    } catch (error) {
      console.error(`Error checking if table ${tableName} exists:`, error);
      return false;
    }
  }

  /**
   * Create bot settings table if it doesn't exist
   */
  private async createBotSettingsTable(): Promise<void> {
    try {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "bot_settings" (
          "id" SERIAL PRIMARY KEY,
          "is_active" BOOLEAN DEFAULT TRUE,
          "refresh_interval" INTEGER DEFAULT 3600,
          "last_run" TIMESTAMP,
          "created_at" TIMESTAMP DEFAULT NOW(),
          "updated_at" TIMESTAMP DEFAULT NOW()
        );
        
        CREATE TABLE IF NOT EXISTS "bot_execution_logs" (
          "id" SERIAL PRIMARY KEY,
          "start_time" TIMESTAMP DEFAULT NOW(),
          "end_time" TIMESTAMP,
          "status" TEXT DEFAULT 'pending',
          "videos_processed" INTEGER DEFAULT 0,
          "views_updated" INTEGER DEFAULT 0,
          "earnings_updated" NUMERIC DEFAULT '0',
          "errors" TEXT,
          "details" JSONB
        );
        
        INSERT INTO "bot_settings" ("is_active", "refresh_interval")
        SELECT TRUE, 3600
        WHERE NOT EXISTS (SELECT 1 FROM "bot_settings");
      `);
      
      console.log('Bot tables created successfully');
    } catch (error) {
      console.error('Error creating bot tables:', error);
    }
  }

  /**
   * Start scheduled runs at the specified interval
   */
  public startScheduledRuns(intervalSeconds: number): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

    // Convert seconds to milliseconds for setInterval
    this.intervalId = setInterval(() => {
      this.runBot().catch(err => console.error('Error during scheduled bot run:', err));
    }, intervalSeconds * 1000);

    console.log(`Bot service scheduled to run every ${intervalSeconds} seconds`);
  }

  /**
   * Stop the scheduled runs
   */
  public stopScheduledRuns(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('Bot service scheduled runs stopped');
    }
  }

  /**
   * Run the bot to refresh video stats and update earnings
   */
  public async runBot(): Promise<number | null> {
    if (this.isRunning) {
      console.log('Bot is already running, skipping this run');
      return null;
    }

    this.isRunning = true;
    let logId: number | null = null;

    try {
      // Check if bot_execution_logs table exists
      const logsTableExists = await this.checkTableExists('bot_execution_logs');
      
      if (!logsTableExists) {
        console.log('Bot execution logs table does not exist yet');
        await this.createBotSettingsTable();
      }
      
      // Create an execution log entry
      const logResult = await db.insert(botExecutionLogs)
        .values({
          startTime: new Date(),
          status: 'running',
        })
        .returning({ id: botExecutionLogs.id });

      logId = logResult[0]?.id;
      this.lastRunId = logId;

      // Update bot settings with last run time
      await db.update(botSettings)
        .set({ lastRun: new Date(), updatedAt: new Date() });

      // Fetch all active published videos
      const activeVideos = await db.select().from(publishedVideos)
        .where(sql`${publishedVideos.status} = 'Active'`);

      let videosProcessed = 0;
      let viewsUpdated = 0;
      let earningsUpdated = 0;
      let errors: string[] = [];

      // Process each video
      for (const video of activeVideos) {
        try {
          // Save the current view count
          const previousViews = video.views || 0;
          
          // Fetch updated stats from the platform API
          const stats = await getVideoStats(video.platform, video.postId);
          
          // Skip if no stats could be retrieved
          if (!stats || typeof stats.views !== 'number') {
            errors.push(`Could not fetch stats for video ID ${video.id} on ${video.platform}`);
            continue;
          }

          // Calculate new views and earnings
          const newViews = stats.views;
          const viewDifference = Math.max(0, newViews - previousViews);

          if (viewDifference > 0) {
            // Fetch the brand to get payout rate
            const [brand] = await db.select().from(brands)
              .where(sql`${brands.id} = ${video.campaignId}`);

            if (!brand) {
              errors.push(`Brand not found for video ID ${video.id}`);
              continue;
            }

            // Calculate earnings based on views
            // Formula: (viewDifference / 1,000,000) * payoutPerMillion
            const payoutRate = brand.payoutPerMillion || 100000; // Default to $100 per million if not set
            const newEarnings = (viewDifference / 1000000) * payoutRate;
            const totalEarnings = (video.earnings || 0) + newEarnings;

            // Update the video with new stats
            await db.update(publishedVideos)
              .set({
                views: newViews,
                earnings: totalEarnings,
              })
              .where(sql`${publishedVideos.id} = ${video.id}`);

            // Process referral earnings if this generated new earnings
            if (newEarnings > 0) {
              await this.processReferralEarnings(video.userId, video.id, newEarnings);
            }

            viewsUpdated += viewDifference;
            earningsUpdated += newEarnings;
          }

          videosProcessed++;
        } catch (error) {
          console.error(`Error processing video ID ${video.id}:`, error);
          errors.push(`Error processing video ID ${video.id}: ${error}`);
        }
      }

      // Update the execution log with results
      await db.update(botExecutionLogs)
        .set({
          endTime: new Date(),
          videosProcessed,
          viewsUpdated,
          earningsUpdated,
          errors: errors.length > 0 ? errors.join('; ') : null,
          status: 'completed',
          details: {
            processedVideos: activeVideos.map((v: any) => v.id),
            errors
          }
        })
        .where(sql`${botExecutionLogs.id} = ${logId}`);

      console.log(`Bot run completed: ${videosProcessed} videos processed, ${viewsUpdated} views updated, $${earningsUpdated.toFixed(2)} earnings updated`);
      return logId;
    } catch (error) {
      console.error('Error during bot run:', error);
      
      // Update log with error if we have a log ID
      if (logId) {
        await db.update(botExecutionLogs)
          .set({
            endTime: new Date(),
            status: 'failed',
            errors: `${error}`
          })
          .where(sql`${botExecutionLogs.id} = ${logId}`);
      }
      
      return null;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Process referral earnings for a given user and video
   */
  private async processReferralEarnings(userId: number, publishedVideoId: number, newEarnings: number): Promise<void> {
    try {
      // Check if this user was referred by someone
      const [user] = await db.execute(sql`
        SELECT referred_by_id FROM users
        WHERE id = ${userId} AND referred_by_id IS NOT NULL
      `);

      if (!user || !user.referred_by_id) {
        return; // User was not referred by anyone
      }

      const referrerId = user.referred_by_id;
      
      // Calculate referral fee (5% of earnings)
      const referralAmount = newEarnings * 0.05;
      
      // Record the referral earning
      await db.insert(referralEarnings).values({
        affiliateId: referrerId,
        referredId: userId,
        publishedVideoId,
        amount: referralAmount,
        status: 'pending'
      });

      // Update affiliate stats
      await db.execute(sql`
        UPDATE affiliation_stats
        SET total_earnings = total_earnings + ${referralAmount},
            pending_earnings = pending_earnings + ${referralAmount},
            last_earnings_update = NOW()
        WHERE user_id = ${referrerId}
      `);
    } catch (error) {
      console.error(`Error processing referral earnings for user ${userId}:`, error);
    }
  }

  /**
   * Get the current status of the bot service
   */
  public async getStatus(): Promise<{
    isRunning: boolean;
    lastRunId: number | null;
    settings: any;
    lastExecutionLog: any | null;
  }> {
    try {
      // Check if tables exist
      const settingsTableExists = await this.checkTableExists('bot_settings');
      const logsTableExists = await this.checkTableExists('bot_execution_logs');
      
      if (!settingsTableExists) {
        return {
          isRunning: this.isRunning,
          lastRunId: this.lastRunId,
          settings: { isActive: false, refreshInterval: 3600 },
          lastExecutionLog: null
        };
      }
      
      const [settings] = await db.select().from(botSettings).limit(1);
      
      let lastLog = null;
      if (logsTableExists && this.lastRunId) {
        const [log] = await db.select().from(botExecutionLogs)
          .where(sql`${botExecutionLogs.id} = ${this.lastRunId}`);
        
        lastLog = log;
      }
      
      return {
        isRunning: this.isRunning,
        lastRunId: this.lastRunId,
        settings: settings || { isActive: false, refreshInterval: 3600 },
        lastExecutionLog: lastLog
      };
    } catch (error) {
      console.error('Error getting bot status:', error);
      return {
        isRunning: this.isRunning,
        lastRunId: this.lastRunId,
        settings: { isActive: false, refreshInterval: 3600 },
        lastExecutionLog: null
      };
    }
  }

  /**
   * Update bot settings
   */
  public async updateSettings(isActive: boolean, refreshInterval: number): Promise<void> {
    try {
      // Check if table exists
      const tableExists = await this.checkTableExists('bot_settings');
      
      if (!tableExists) {
        await this.createBotSettingsTable();
      }
      
      const [settings] = await db.select().from(botSettings).limit(1);
      
      if (settings) {
        await db.update(botSettings)
          .set({
            isActive,
            refreshInterval,
            updatedAt: new Date()
          });
      } else {
        await db.insert(botSettings).values({
          isActive,
          refreshInterval
        });
      }
      
      // Update scheduled runs if active
      if (isActive) {
        this.startScheduledRuns(refreshInterval);
      } else {
        this.stopScheduledRuns();
      }
    } catch (error) {
      console.error('Error updating bot settings:', error);
    }
  }

  /**
   * Get execution logs
   */
  public async getExecutionLogs(limit: number = 10, offset: number = 0): Promise<any[]> {
    try {
      // Check if table exists
      const tableExists = await this.checkTableExists('bot_execution_logs');
      
      if (!tableExists) {
        return [];
      }
      
      return db.select().from(botExecutionLogs)
        .orderBy(sql`${botExecutionLogs.startTime} DESC`)
        .limit(limit)
        .offset(offset);
    } catch (error) {
      console.error('Error getting execution logs:', error);
      return [];
    }
  }
}

// Helper function to get video stats from platforms
async function getVideoStats(platform: string, postId: string): Promise<{ views: number } | null> {
  // This is a placeholder. In a real implementation, you would call the
  // appropriate platform API to get the latest view count.
  
  // For demonstration purposes, we'll generate a random increase in views
  const randomIncrease = Math.floor(Math.random() * 100);
  return { views: randomIncrease };
}

// Export a singleton instance
export const botService = BotService.getInstance();