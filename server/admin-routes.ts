import { Express, Request, Response } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { 
  adminLogin, 
  adminLogout, 
  getCurrentAdmin, 
  isAdminAuthenticated, 
  createAdmin, 
  hasAdminRole 
} from "./admin-auth.js";
import { hashPassword } from "./auth.js";
import { 
  users, 
  brands, 
  publishedVideos, 
  paymentRecords,
  videos,
  videoBrand,
  connectedAccounts,
  campaigns,
  fraudDetection,
  adminActionLog
} from "../shared/schema.js";
import { eq, and, isNull, sum, desc, sql, or, count, gte, lte } from "drizzle-orm";
import { exec } from "child_process";
import path from "path";

/**
 * Setup admin routes for the application
 * @param app Express app
 */
export function setupAdminRoutes(app: Express) {
  // Admin authentication endpoints
  app.post("/api/admin/login", adminLogin);
  app.post("/api/admin/logout", adminLogout);
  app.get("/api/admin/me", getCurrentAdmin);
  
  // Create admin user endpoint - restricted to owner role
  app.post(
    "/api/admin/create",
    isAdminAuthenticated,
    hasAdminRole(["owner"]),
    createAdmin
  );
  
  // Create test user with sample data (for demonstration purposes)
  app.post(
    "/api/admin/test-user",
    isAdminAuthenticated,
    hasAdminRole(["owner", "admin"]),
    async (req: Request, res: Response) => {
      try {
        // Get options from request body
        const {
          prefix = "test_user",
          videoCount = 3,
          connectAccounts = true,
          earnings = true
        } = req.body;
        
        // Generate a random unique identifier
        const uniqueId = Math.floor(1000 + Math.random() * 9000);
        const username = `${prefix}_${uniqueId}`;
        const email = `${username}@clipcash.test`;
        const password = "test1234";
        
        // Hash the password for storage
        const passwordHash = await hashPassword(password);
        
        // Create test user record
        const [newUser] = await db
          .insert(users)
          .values({
            username,
            email,
            passwordHash,
            displayName: username.replace(/_/g, ' '),
            isTest: true,
            createdAt: new Date(),
            referralCode: `REF${uniqueId}`
          })
          .returning();
        
        const userId = newUser.id;
        console.log(`Created test user: ${username} (ID: ${userId})`);
        
        // Get or create brands
        const existingBrands = await db.query.brands.findMany({
          limit: 2
        });
        
        let stakeBrandId: number, rainbetBrandId: number;
        
        if (existingBrands.length < 2) {
          console.log("Creating sample brands...");
          
          const [stakeBrand] = await db.insert(brands).values({
            name: "Stake",
            logoUrl: "/uploads/stake-logo.png",
            payoutPerMillion: 100000, // Payout rate per million views
            bonus: "50% first deposit",
            tag: "casino"
          }).returning();
          stakeBrandId = stakeBrand.id;
          
          const [rainbetBrand] = await db.insert(brands).values({
            name: "Rainbet",
            logoUrl: "/uploads/rainbet-logo.png",
            payoutPerMillion: 120000, // Payout rate per million views
            bonus: "Free spin on signup",
            tag: "betting"
          }).returning();
          rainbetBrandId = rainbetBrand.id;
        } else {
          stakeBrandId = existingBrands[0].id;
          rainbetBrandId = existingBrands[1].id;
        }
        
        // Create sample videos with realistic metadata
        const videoData = [];
        const videoTitles = [
          "Gaming Highlights Montage",
          "Funny Moments Compilation",
          "Best Plays of the Week",
          "Ultimate Reaction Video",
          "Top 10 Casino Wins",
          "How to Win at Slots",
          "Sports Betting Strategy",
          "Tutorial: Gaming Tips",
          "Reaction to Latest Updates",
          "Best Casino Experience"
        ];
        
        const videoDescriptions = [
          "Check out my best gaming moments from this week!",
          "These funny clips will make your day 😂",
          "Watch these incredible plays that will blow your mind",
          "My genuine reaction to the latest trending content",
          "These casino wins will make you want to try your luck",
          "Learn my secret strategy for consistent slot wins",
          "The ultimate guide to smart sports betting",
          "Pro tips to improve your gaming skills fast",
          "My honest reaction to the latest platform changes",
          "Come join me at this amazing online casino"
        ];
        
        const platforms = ["tiktok", "youtube", "instagram"];
        
        const actualVideoCount = Math.min(videoCount, 10); // Limit to 10 max videos
        
        for (let i = 0; i < actualVideoCount; i++) {
          const brandId = i % 2 === 0 ? stakeBrandId : rainbetBrandId;
          const platform = platforms[i % platforms.length];
          const createdDaysAgo = 30 - (i * 3); // Spread videos over the last month
          const createdAt = new Date();
          createdAt.setDate(createdAt.getDate() - createdDaysAgo);
          
          // Create a new unpublished video
          const [video] = await db.insert(videos).values({
            filename: `test-video-${userId}-${i}.mp4`,
            url: `/uploads/test-video-${userId}-${i}.mp4`,
            thumbnailUrl: `/uploads/test-thumbnail-${userId}-${i}.jpg`,
            userId,
            overlayPosition: i % 2 === 0 ? "top-right" : "bottom-right",
            overlaySize: 15 + (i % 3) * 5, // Varies between 15-25
            brandId,
            createdAt
          }).returning();
          
          // Create a published version
          const views = Math.floor(Math.random() * 15000) + 2000; // 2k to 17k views
          const earnings = (views / 1000) * (Math.random() * 0.8 + 0.2); // $0.2 to $1 per 1k views
          
          const [publishedVideo] = await db.insert(publishedVideos).values({
            videoId: video.id,
            userId,
            title: videoTitles[i],
            description: videoDescriptions[i],
            platform,
            postId: `post-${userId}-${i}`,
            postUrl: `https://example.com/${platform}/post-${userId}-${i}`,
            views,
            earnings: parseFloat(earnings.toFixed(2)),
            status: "Active",
            publishedAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000) // 1 day after creation
          }).returning();
          
          videoData.push({
            id: video.id,
            publishedId: publishedVideo.id,
            title: videoTitles[i],
            platform,
            views,
            earnings: parseFloat(earnings.toFixed(2))
          });
        }
        
        // Create connected accounts if requested
        const connectedAccountsData: Record<string, { id: number, username: string }> = {};
        
        if (connectAccounts) {
          const platforms = [
            { name: "tiktok", username: `${username}_tiktok` },
            { name: "youtube", username: `${username}_youtube` },
            { name: "twitter", username: `${username}_twitter` }
          ];
          
          for (const platform of platforms) {
            const [account] = await db.insert(connectedAccounts).values({
              userId,
              platform: platform.name,
              platformUserId: `${platform.name}-${uniqueId}`,
              accessToken: `test_token_${platform.name}_${uniqueId}`,
              refreshToken: `test_refresh_${platform.name}_${uniqueId}`,
              expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
              profileData: {
                username: platform.username,
                displayName: platform.username.replace(/_/g, ' '),
                avatar: `https://placehold.co/100x100?text=${platform.name.slice(0, 2).toUpperCase()}`
              },
              createdAt: new Date()
            }).returning();
            
            connectedAccountsData[platform.name] = {
              id: account.id,
              username: platform.username
            };
          }
        }
        
        // Create payment records if earnings is enabled
        const paymentRecordsData = [];
        
        if (earnings) {
          // Create some past payments (paid)
          const paidPayments = [
            {
              brandId: stakeBrandId,
              amount: 12.50,
              status: "paid",
              paidAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
            },
            {
              brandId: rainbetBrandId,
              amount: 18.75,
              status: "paid",
              paidAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000), // 15 days ago
            }
          ];
          
          for (const paymentData of paidPayments) {
            const [payment] = await db.insert(paymentRecords).values({
              userId,
              ...paymentData,
              notes: `Test payment for ${username}`,
              paymentMethod: "PayPal",
              createdAt: new Date(Number(paymentData.paidAt) - 24 * 60 * 60 * 1000) // 1 day before paid
            }).returning();
            
            paymentRecordsData.push({
              id: payment.id,
              amount: payment.amount,
              status: payment.status
            });
          }
          
          // Create a pending payment
          const [pendingPayment] = await db.insert(paymentRecords).values({
            userId,
            brandId: stakeBrandId,
            amount: 24.35,
            status: "pending",
            notes: `Pending payment for ${username}`,
            createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) // 5 days ago
          }).returning();
          
          paymentRecordsData.push({
            id: pendingPayment.id,
            amount: pendingPayment.amount,
            status: pendingPayment.status
          });
        }
        
        // Return the created user data
        res.json({
          message: "Test user created successfully",
          username,
          password,
          email,
          id: userId,
          videosCreated: videoData.length,
          videos: videoData,
          connectedAccounts: connectedAccountsData,
          paymentRecords: paymentRecordsData
        });
      } catch (error) {
        console.error("Error creating test user:", error);
        res.status(500).json({
          message: "Failed to create test user",
          error: (error as Error).message
        });
      }
    }
  );
  
  // Get user payment details
  app.get(
    "/api/admin/payments",
    isAdminAuthenticated,
    async (req: Request, res: Response) => {
      try {
        // Get all users
        const usersList = await db.select().from(users);
        
        // Get all brands
        const brandsList = await db.select().from(brands);

        // Get all published videos to calculate earnings per brand for each user
        const videosData = await db.select({
          userId: publishedVideos.userId,
          brandId: videoBrand.brandId,
          earnings: publishedVideos.earnings
        })
        .from(publishedVideos)
        .innerJoin(videos, eq(publishedVideos.videoId, videos.id))
        .innerJoin(videoBrand, eq(videos.id, videoBrand.videoId));

        // Get already paid amounts
        const paidAmounts = await db.select({
          userId: paymentRecords.userId,
          brandId: paymentRecords.brandId,
          paidAmount: sql<number>`SUM(${paymentRecords.amount})`
        })
        .from(paymentRecords)
        .where(eq(paymentRecords.status, 'paid'))
        .groupBy(paymentRecords.userId, paymentRecords.brandId);

        // Calculate earnings per brand for each user
        const userPayments = usersList.map((user: any) => {
          // Filter videos for this user
          const userVideos = videosData.filter((v: any) => v.userId === user.id);
          
          // Calculate earnings by brand
          const brandPayments = brandsList.map((brand: any) => {
            // Sum earnings for this brand
            const brandVideos = userVideos.filter((v: any) => v.brandId === brand.id);
            const totalEarned = brandVideos.reduce((sum: any, v: any) => sum + (v.earnings || 0), 0);
            
            // Find paid amount for this brand
            const paidRecord = paidAmounts.find((p: any) => 
              p.userId === user.id && p.brandId === brand.id
            );
            const totalPaid = paidRecord?.paidAmount || 0;
            
            // Calculate amount still owed
            const amountOwed = Math.max(0, totalEarned - totalPaid);
            
            return {
              brandId: brand.id,
              brandName: brand.name,
              amountOwed
            };
          }).filter((bp: any) => bp.amountOwed > 0);  // Only include brands with money owed
          
          // Calculate total owed across all brands
          const totalOwed = brandPayments.reduce((sum: any, bp: any) => sum + bp.amountOwed, 0);
          
          return {
            userId: user.id,
            username: user.username,
            email: user.email,
            displayName: user.displayName,
            totalOwed,
            brandPayments
          };
        });
        
        res.json(userPayments);
      } catch (error) {
        console.error("Error getting payment data:", error);
        res.status(500).json({ message: "Failed to get payment data" });
      }
    }
  );
  
  // Mark payment as paid
  app.post(
    "/api/admin/payments/mark-as-paid",
    isAdminAuthenticated,
    async (req: Request, res: Response) => {
      try {
        const schema = z.object({
          userId: z.number(),
          brandId: z.number().nullable(),
          amount: z.number().positive(),
          notes: z.string().optional()
        });
        
        const { userId, brandId, amount, notes } = schema.parse(req.body);
        
        // Get admin ID from session
        const adminId = req.session.admin!.id;
        
        if (brandId === null) {
          // Mark all brands as paid
          // First, get the list of brand payments due
          const query = await db.select({
            userId: publishedVideos.userId,
            brandId: videoBrand.brandId,
            earnings: sql<number>`SUM(${publishedVideos.earnings})`
          })
          .from(publishedVideos)
          .innerJoin(videos, eq(publishedVideos.videoId, videos.id))
          .innerJoin(videoBrand, eq(videos.id, videoBrand.videoId))
          .where(eq(publishedVideos.userId, userId))
          .groupBy(publishedVideos.userId, videoBrand.brandId);
          
          // For each brand, create a payment record
          for (const record of query as any[]) {
            // Check if there's any amount due after subtracting previous payments
            const paidAmounts = await db.select({
              paidAmount: sql<number>`SUM(${paymentRecords.amount})`
            })
            .from(paymentRecords)
            .where(and(
              eq(paymentRecords.userId, userId),
              eq(paymentRecords.brandId, record.brandId),
              eq(paymentRecords.status, 'paid')
            ));
            
            const totalPaid = paidAmounts[0]?.paidAmount || 0;
            const amountDue = Math.max(0, record.earnings - totalPaid);
            
            if (amountDue > 0) {
              // Create payment record
              await db.insert(paymentRecords).values({
                userId,
                brandId: record.brandId,
                amount: amountDue,
                status: 'paid',
                notes: notes || `Paid by admin ${req.session.admin!.username}`,
                paymentMethod: 'admin',
                paidAt: new Date(),
                paidByAdminId: adminId
              });
            }
          }
        } else {
          // Mark specific brand as paid
          await db.insert(paymentRecords).values({
            userId,
            brandId,
            amount,
            status: 'paid',
            notes: notes || `Paid by admin ${req.session.admin!.username}`,
            paymentMethod: 'admin',
            paidAt: new Date(),
            paidByAdminId: adminId
          });
        }
        
        res.status(200).json({ message: "Payment marked as paid successfully" });
      } catch (error) {
        console.error("Error marking payment as paid:", error);
        res.status(500).json({ message: "Failed to mark payment as paid" });
      }
    }
  );
  
  // Get payment history
  app.get(
    "/api/admin/payments/history",
    isAdminAuthenticated,
    async (req: Request, res: Response) => {
      try {
        // Get all payment records with user and brand information
        const paymentHistoryQuery = db
          .select({
            id: paymentRecords.id,
            userId: paymentRecords.userId,
            username: users.username,
            email: users.email,
            brandId: paymentRecords.brandId,
            brandName: brands.name,
            amount: paymentRecords.amount,
            status: paymentRecords.status,
            notes: paymentRecords.notes,
            paymentMethod: paymentRecords.paymentMethod,
            paidAt: paymentRecords.paidAt,
            paidByAdminId: paymentRecords.paidByAdminId,
            createdAt: paymentRecords.createdAt
          })
          .from(paymentRecords)
          .innerJoin(users, eq(paymentRecords.userId, users.id))
          .innerJoin(brands, eq(paymentRecords.brandId, brands.id))
          .orderBy(desc(paymentRecords.paidAt));
        
        // Apply filters if provided
        if (req.query.userId) {
          const userId = parseInt(req.query.userId as string);
          paymentHistoryQuery.where(eq(paymentRecords.userId, userId));
        }
        
        if (req.query.brandId) {
          const brandId = parseInt(req.query.brandId as string);
          paymentHistoryQuery.where(eq(paymentRecords.brandId, brandId));
        }
        
        if (req.query.status) {
          paymentHistoryQuery.where(eq(paymentRecords.status, req.query.status as string));
        }
        
        const paymentHistory = await paymentHistoryQuery;
        
        res.json(paymentHistory);
      } catch (error) {
        console.error("Error getting payment history:", error);
        res.status(500).json({ message: "Failed to get payment history" });
      }
    }
  );
  
  // Get payment statistics
  app.get(
    "/api/admin/payments/stats",
    isAdminAuthenticated,
    async (req: Request, res: Response) => {
      try {
        // Get total paid amount
        const totalPaidQuery = await db.select({
          totalPaid: sql<number>`SUM(${paymentRecords.amount})`
        })
        .from(paymentRecords)
        .where(eq(paymentRecords.status, 'paid'));
        
        const totalPaid = totalPaidQuery[0]?.totalPaid || 0;
        
        // Get total earnings
        const totalEarningsQuery = await db.select({
          totalEarnings: sql<number>`SUM(${publishedVideos.earnings})`
        })
        .from(publishedVideos);
        
        const totalEarnings = totalEarningsQuery[0]?.totalEarnings || 0;
        
        // Get total owed
        const totalOwed = Math.max(0, totalEarnings - totalPaid);
        
        // Get count of users with payments due
        const usersWithPaymentsDueQuery = await db.select({
          userId: publishedVideos.userId,
          totalEarnings: sql<number>`SUM(${publishedVideos.earnings})`
        })
        .from(publishedVideos)
        .groupBy(publishedVideos.userId);
        
        // For each user, check if they have outstanding payments
        let usersWithPaymentsDue = 0;
        for (const user of usersWithPaymentsDueQuery) {
          const paidAmountsQuery = await db.select({
            paidAmount: sql<number>`SUM(${paymentRecords.amount})`
          })
          .from(paymentRecords)
          .where(and(
            eq(paymentRecords.userId, user.userId),
            eq(paymentRecords.status, 'paid')
          ));
          
          const paidAmount = paidAmountsQuery[0]?.paidAmount || 0;
          if (user.totalEarnings > paidAmount) {
            usersWithPaymentsDue++;
          }
        }
        
        // Get payment history stats
        const paymentHistoryQuery = await db.select({
          count: sql<number>`COUNT(*)`,
          totalAmount: sql<number>`SUM(${paymentRecords.amount})`
        })
        .from(paymentRecords)
        .where(eq(paymentRecords.status, 'paid'));
        
        const paymentHistoryCount = paymentHistoryQuery[0]?.count || 0;
        const paymentHistoryTotal = paymentHistoryQuery[0]?.totalAmount || 0;
        
        res.json({
          totalEarnings,
          totalPaid,
          totalOwed,
          usersWithPaymentsDue,
          paymentHistoryCount,
          paymentHistoryTotal
        });
      } catch (error) {
        console.error("Error getting payment stats:", error);
        res.status(500).json({ message: "Failed to get payment stats" });
      }
    }
  );
}