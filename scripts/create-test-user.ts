import { db } from "../server/db";
import { users, videos, publishedVideos, brands, videoBrand, paymentRecords } from "../shared/schema";
import { hashPassword } from "../server/auth";
import { eq, sql } from "drizzle-orm";

/**
 * This script creates a test user account with sample data for demonstration purposes.
 * It populates the database with:
 * 1. A test user
 * 2. Sample videos
 * 3. Sample earnings data
 * 
 * This is intended for internal testing only, to showcase functionality.
 */
async function createTestUser() {
  console.log("Starting test user creation process...");

  // Test user details
  const testUser = {
    username: "testuser",
    email: "testuser@example.com",
    displayName: "Test User",
    passwordHash: await hashPassword("test123"), // Simple password for testing
    createdAt: new Date(),
    isTest: true, // Mark this as a test account
  };

  // Check if test user already exists
  const existingUser = await db.query.users.findFirst({
    where: eq(users.username, testUser.username),
  });

  let userId: number;

  if (existingUser) {
    console.log("Test user already exists with ID:", existingUser.id);
    userId = existingUser.id;
    
    // Make sure existing test user has isTest flag set to true
    await db.update(users)
      .set({ isTest: true })
      .where(eq(users.id, userId));
    console.log("Updated test user to have isTest=true flag");
  } else {
    // Create test user
    const [newUser] = await db.insert(users).values(testUser).returning();
    userId = newUser.id;
    console.log("Created test user with ID:", userId);
  }

  // Create sample brands if they don't exist
  const existingBrands = await db.query.brands.findMany();
  let stakeBrandId: number;
  let rainbetBrandId: number;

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
    
    console.log("Created sample brands: Stake (ID:", stakeBrandId, ") and Rainbet (ID:", rainbetBrandId, ")");
  } else {
    stakeBrandId = existingBrands[0].id;
    rainbetBrandId = existingBrands[1].id;
    console.log("Using existing brands: Stake (ID:", stakeBrandId, ") and Rainbet (ID:", rainbetBrandId, ")");
  }

  // Create sample videos if test user has no videos
  const existingVideos = await db.query.videos.findMany({
    where: eq(videos.userId, userId),
  });

  if (existingVideos.length === 0) {
    console.log("Creating sample videos for test user...");
    
    // Sample video data
    const sampleVideos = [
      {
        filename: "test-video-1.mp4",
        url: "/uploads/test-video-1.mp4",
        thumbnailUrl: "/uploads/test-thumbnail-1.jpg",
        userId: userId,
        overlayPosition: "bottom-right",
        overlaySize: 20,
        overlayX: null,
        overlayY: null,
        customPositioning: false,
        createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
        title: "Gaming Highlights", // For later use in published videos
        description: "Best moments from my recent gaming streams" // For later use in published videos
      },
      {
        filename: "test-video-2.mp4",
        url: "/uploads/test-video-2.mp4",
        thumbnailUrl: "/uploads/test-thumbnail-2.jpg",
        userId: userId,
        overlayPosition: "top-right",
        overlaySize: 15,
        overlayX: null,
        overlayY: null,
        customPositioning: false,
        createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000), // 15 days ago
        title: "Reaction Video", // For later use in published videos
        description: "Reacting to the latest trending memes" // For later use in published videos
      },
      {
        filename: "test-video-3.mp4",
        url: "/uploads/test-video-3.mp4",
        thumbnailUrl: "/uploads/test-thumbnail-3.jpg",
        userId: userId,
        overlayPosition: "bottom-left",
        overlaySize: 25,
        overlayX: null,
        overlayY: null,
        customPositioning: false,
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        title: "Tutorial: How to Win", // For later use in published videos
        description: "Step-by-step guide to improve your gaming skills" // For later use in published videos
      }
    ];
    
    // Insert videos and associate with brands
    for (const videoData of sampleVideos) {
      // Extract title and description for later use
      const { title, description, ...videoInsertData } = videoData;
      
      const [video] = await db.insert(videos).values(videoInsertData).returning();
      console.log("Created video with ID:", video.id);
      
      // Associate with a brand (alternate between the two brands)
      const brandId = video.id % 2 === 0 ? stakeBrandId : rainbetBrandId;
      
      await db.insert(videoBrand).values({
        videoId: video.id,
        brandId: brandId
      });
      
      // Create published video record - handle schema differences
      try {
        // First try with userId (matches schema.ts but might not match actual DB)
        const [publishedVideo] = await db.insert(publishedVideos).values({
          videoId: video.id,
          title: videoData.title,
          description: videoData.description,
          platform: video.id % 2 === 0 ? "tiktok" : "youtube",
          postId: `post-${video.id}`,
          postUrl: `https://example.com/post-${video.id}`,
          views: Math.floor(Math.random() * 10000) + 1000, // Random views between 1000-11000
          earnings: (Math.floor(Math.random() * 50) + 10) / 100, // Random earnings between $0.10-$0.60
          status: "Active",
          publishedAt: new Date(),
          userId: userId,
        }).returning();
        
        console.log("Published video with ID:", publishedVideo.id, "- Views:", publishedVideo.views, "- Earnings: $", publishedVideo.earnings);
      } catch (error) {
        if (error.message && error.message.includes("user_id")) {
          // Try without userId if the column doesn't exist
          const [publishedVideo] = await db.insert(publishedVideos).values({
            videoId: video.id,
            title: videoData.title,
            description: videoData.description,
            platform: video.id % 2 === 0 ? "tiktok" : "youtube",
            postId: `post-${video.id}`,
            postUrl: `https://example.com/post-${video.id}`,
            views: Math.floor(Math.random() * 10000) + 1000, // Random views between 1000-11000
            earnings: (Math.floor(Math.random() * 50) + 10) / 100, // Random earnings between $0.10-$0.60
            status: "Active",
            publishedAt: new Date(),
          }).returning();
          
          console.log("Published video with ID:", publishedVideo.id, "- Views:", publishedVideo.views, "- Earnings: $", publishedVideo.earnings);
        } else {
          // If it's a different error, rethrow it
          throw error;
        }
      }
    }
    
    // Create payment records for completed payments
    const samplePayments = [
      {
        userId: userId,
        brandId: stakeBrandId,
        amount: 25.50,
        status: "paid",
        paymentMethod: "PayPal",
        notes: "Previous payout from Stake",
        paidAt: new Date(Date.now() - 59 * 24 * 60 * 60 * 1000), // 59 days ago
        createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), // 60 days ago
      },
      {
        userId: userId,
        brandId: rainbetBrandId,
        amount: 15.75,
        status: "paid",
        paymentMethod: "Cryptocurrency",
        notes: "BTC payment for Rainbet promotions",
        paidAt: new Date(Date.now() - 29 * 24 * 60 * 60 * 1000), // 29 days ago
        createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
      }
    ];
    
    for (const paymentData of samplePayments) {
      const [payment] = await db.insert(paymentRecords).values(paymentData).returning();
      console.log("Created payment record:", payment.id, "- Amount: $", payment.amount, "- Status:", payment.status);
    }
  } else {
    console.log("Test user already has", existingVideos.length, "videos. Skipping video creation.");
  }

  console.log("\nTest user setup completed!");
  console.log("Username:", testUser.username);
  console.log("Password:", "test123");
  console.log("Email:", testUser.email);
  console.log("\nYou can now login with these credentials to view the test data.");
  
  // Exit the process
  process.exit(0);
}

// Run the function
createTestUser().catch(err => {
  console.error("Error creating test user:", err);
  process.exit(1);
});