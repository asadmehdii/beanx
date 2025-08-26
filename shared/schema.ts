import { pgTable, text, serial, integer, boolean, timestamp, json, jsonb, varchar, real, unique, uuid, primaryKey, numeric, foreignKey, bigint as pgBigInt } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Bot settings and execution logs
export const botSettings = pgTable("bot_settings", {
  id: serial("id").primaryKey(),
  isActive: boolean("is_active").default(true),
  refreshInterval: integer("refresh_interval").default(3600), // Default 1 hour in seconds
  lastRun: timestamp("last_run"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const botExecutionLogs = pgTable("bot_execution_logs", {
  id: serial("id").primaryKey(),
  startTime: timestamp("start_time").defaultNow(),
  endTime: timestamp("end_time"),
  status: text("status").default("pending"), // pending, running, completed, failed
  videosProcessed: integer("videos_processed").default(0),
  viewsUpdated: integer("views_updated").default(0),
  earningsUpdated: numeric("earnings_updated").default("0"),
  errors: text("errors"),
  details: jsonb("details"),
});

// Enhanced User schema with more authentication fields, KYC, and affiliation support
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name"),
  createdAt: timestamp("created_at").defaultNow(),
  lastLogin: timestamp("last_login"),
  status: text("status").default("active"),
  isTest: boolean("is_test").default(false),
  role: text("role").default("user").notNull(), // 'user', 'admin', 'owner'
  
  // User profile data
  profilePicture: text("profile_picture"),
  
  // KYC verification fields
  kycStatus: text("kyc_status").default("unverified"), // unverified, pending, verified, rejected
  kycVerifiedAt: timestamp("kyc_verified_at"),
  kycRejectionReason: text("kyc_rejection_reason"),
  
  // Affiliation fields
  referralCode: text("referral_code").unique(),
  referredById: integer("referred_by_id"),
  referralRegisteredAt: timestamp("referral_registered_at"),
  
  // Stripe Connect fields
  stripeAccountId: text("stripe_account_id"),
  stripeAccountStatus: text("stripe_account_status"),
  stripeOnboardingComplete: boolean("stripe_onboarding_complete").default(false),
  
  // Creator validation fields
  isApproved: boolean("is_approved").default(false),
  approvalStatus: text("approval_status").default("pending"), // pending, approved, rejected
  approvedCategory: text("approved_category"),
  rejectionReason: text("rejection_reason"),
  approvedAt: timestamp("approved_at"),
  approvedByAdminId: integer("approved_by_admin_id"),
  socialData: jsonb("social_data").default({}),
});

// KYC verification documents
export const kycDocuments = pgTable("kyc_documents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  documentType: text("document_type").notNull(), // passport, id_card, driver_license, etc.
  fileUrl: text("file_url").notNull(),
  status: text("status").default("pending"), // pending, approved, rejected
  rejectionReason: text("rejection_reason"),
  submittedAt: timestamp("submitted_at").defaultNow(),
  reviewedAt: timestamp("reviewed_at"),
  reviewedById: integer("reviewed_by_id"), // Admin who reviewed the document
});

export const kycDocumentsRelations = relations(kycDocuments, ({ one }) => ({
  user: one(users, {
    fields: [kycDocuments.userId],
    references: [users.id],
  }),
  reviewedBy: one(adminUsers, {
    fields: [kycDocuments.reviewedById],
    references: [adminUsers.id],
  }),
}));

export const usersRelations = relations(users, ({ many, one }) => ({
  videos: many(videos),
  connectedAccounts: many(connectedAccounts),
  paymentMethods: many(paymentMethods),
  kycDocuments: many(kycDocuments),
  autoPostSettings: one(autoPostSettings, {
    fields: [users.id],
    references: [autoPostSettings.userId],
  }),
  referredBy: one(users, {
    fields: [users.referredById],
    references: [users.id],
  }),
  referrals: many(users, {
    relationName: "user_referrals",
  }),
  affiliationStats: many(affiliationStats),
  approvedBy: one(adminUsers, {
    fields: [users.approvedByAdminId],
    references: [adminUsers.id],
  }),
}));

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  passwordHash: true,
  createdAt: true,
  lastLogin: true,
  status: true,
  isTest: true,
  kycStatus: true,
  kycVerifiedAt: true,
  kycRejectionReason: true,
  referralCode: true,
  referredById: true,
  referralRegisteredAt: true,
  profilePicture: true,
  stripeAccountId: true,
  stripeOnboardingComplete: true,
  role: true,
  isApproved: true,
  approvalStatus: true,
  approvedCategory: true,
  rejectionReason: true,
  approvedAt: true,
  approvedByAdminId: true,
  socialData: true,
}).extend({
  password: z.string().min(6, "Password must be at least 6 characters"),
  profilePicture: z.string().optional(),
  role: z.enum(["user", "admin", "owner"]).optional(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Connected Accounts schema for social media and payment platforms with OAuth support
export const connectedAccounts = pgTable("connected_accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  platform: varchar("platform", { length: 50 }).notNull(), // tiktok, youtube, twitter, instagram, etc.
  platformUserId: varchar("platform_user_id", { length: 255 }).notNull(), // The user's id on the platform
  accessToken: text("access_token"),    // OAuth access token
  refreshToken: text("refresh_token"),  // OAuth refresh token
  tokenSecret: text("token_secret"),    // OAuth 1.0a token secret (used by Twitter)
  expiresAt: timestamp("expires_at"), // When the access token expires
  profileData: jsonb("profile_data"),   // Additional platform-specific data
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => {
  return {
    unq: unique("connected_accounts_user_id_platform_key").on(table.userId, table.platform)
  };
});

export const connectedAccountsRelations = relations(connectedAccounts, ({ one }) => ({
  user: one(users, {
    fields: [connectedAccounts.userId],
    references: [users.id],
  }),
}));

export const insertConnectedAccountSchema = createInsertSchema(connectedAccounts).omit({
  id: true,
  createdAt: true,
  // Make these fields optional for OAuth flow
  accessToken: true,
  refreshToken: true,
  tokenSecret: true,
  expiresAt: true,
  platformUserId: true,
  profileData: true,
}).extend({
  // Add them back as optional fields
  accessToken: z.string().optional(),
  refreshToken: z.string().optional(),
  tokenSecret: z.string().optional(),
  expiresAt: z.date().optional(),
  platformUserId: z.string().optional(),
  profileData: z.any().optional(),
});

export type InsertConnectedAccount = z.infer<typeof insertConnectedAccountSchema>;
export type ConnectedAccount = typeof connectedAccounts.$inferSelect;

// Payment Methods schema for crypto, PayPal, and casino
// Affiliation statistics for tracking referrals and earnings
export const affiliationStats = pgTable("affiliation_stats", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  totalReferrals: integer("total_referrals").default(0),
  activeReferrals: integer("active_referrals").default(0), // Referrals who have published videos
  totalEarnings: real("total_earnings").default(0), // 5% of referred users' earnings
  pendingEarnings: real("pending_earnings").default(0), // Not yet paid out
  lastEarningsUpdate: timestamp("last_earnings_update").defaultNow(),
});

export const affiliationStatsRelations = relations(affiliationStats, ({ one }) => ({
  user: one(users, {
    fields: [affiliationStats.userId],
    references: [users.id],
  }),
}));

// Referral earnings history - tracks individual earnings from referrals
export const referralEarnings = pgTable("referral_earnings", {
  id: serial("id").primaryKey(),
  affiliateId: integer("affiliate_id").notNull(), // User who referred
  referredId: integer("referred_id").notNull(), // User who was referred
  publishedVideoId: integer("published_video_id").notNull(), // Video that generated earnings
  amount: real("amount").notNull(), // 5% of the earnings from this video
  status: text("status").default("pending").notNull(), // pending, paid
  createdAt: timestamp("created_at").defaultNow(),
  paidAt: timestamp("paid_at"),
});

export const referralEarningsRelations = relations(referralEarnings, ({ one }) => ({
  affiliate: one(users, {
    fields: [referralEarnings.affiliateId],
    references: [users.id],
  }),
  referred: one(users, {
    fields: [referralEarnings.referredId],
    references: [users.id],
  }),
  publishedVideo: one(publishedVideos, {
    fields: [referralEarnings.publishedVideoId],
    references: [publishedVideos.id],
  }),
}));

// Enhanced payment methods schema for crypto, PayPal, and casino
export const paymentMethods = pgTable("payment_methods", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(), // 'paypal', 'crypto', 'casino'
  name: text("name").notNull(), // Display name for the payment method
  details: jsonb("details").notNull(), // Type-specific details (PayPalDetails, CryptoDetails, CasinoDetails)
  isDefault: boolean("is_default").default(false),
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const paymentMethodsRelations = relations(paymentMethods, ({ one }) => ({
  user: one(users, {
    fields: [paymentMethods.userId],
    references: [users.id],
  }),
}));

export const insertPaymentMethodSchema = createInsertSchema(paymentMethods).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPaymentMethod = z.infer<typeof insertPaymentMethodSchema>;
export type PaymentMethod = typeof paymentMethods.$inferSelect;

// Enhanced brands schema with AI prompt support
export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  overlayGifUrl: text("overlay_gif_url"), // Nouveau champ pour les GIF animés
  payoutPerMillion: integer("payout_per_million").default(100000), // $100 per million views
  // Standardized canonical field in cents
  payoutPerMillionCents: integer("payout_per_million_cents").notNull().default(100000),
  bonus: text("bonus"),
  tag: text("tag"), // Category tag for the brand
  aiPrompt: text("ai_prompt"), // AI prompt for content validation and analysis
  bannedWords: text("banned_words"), // JSON array of banned words for STT analysis
  requiredVisuals: text("required_visuals"), // JSON array of required visual elements
  active: boolean("active").default(true), // Active/inactive status
  status: text("status").default("active"), // 'active', 'inactive' (legacy field)
  createdAt: timestamp("created_at").defaultNow(),
  // Sponsor portal fields (optional)
  defaultCpm: integer("default_cpm"),
  criteriaPrimary: text("criteria_primary"),
  criteriaExamples: text("criteria_examples"),
  // Critères personnalisés pour la page Upload
  criteriaLine1: text("criteria_line1"), // Ligne 1 des critères
  criteriaLine2: text("criteria_line2"), // Ligne 2 des critères
  criteriaLine3: text("criteria_line3"), // Ligne 3 des critères (fixe)
});

// Campaigns for sponsors
export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  brandId: integer("brand_id").notNull(),
  description: text("description"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  budget: real("budget"),
  status: text("status").default("active"), // 'active', 'inactive', 'completed'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  requiredCategory: text("required_category"), // Catégorie requise pour la campagne
});

export const campaignsRelations = relations(campaigns, ({ one }) => ({
  brand: one(brands, {
    fields: [campaigns.brandId],
    references: [brands.id],
  }),
}));

export const insertCampaignSchema = createInsertSchema(campaigns).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaigns.$inferSelect;

// Campaign performance metrics
export const campaignMetrics = pgTable("campaign_metrics", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  date: timestamp("date").defaultNow(),
  videosGenerated: integer("videos_generated").default(0),
  totalViews: integer("total_views").default(0),
  totalEngagement: integer("total_engagement").default(0), // likes + comments + shares
  totalEarnings: real("total_earnings").default(0),
});

export const campaignMetricsRelations = relations(campaignMetrics, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [campaignMetrics.campaignId],
    references: [campaigns.id],
  }),
}));

export const brandsRelations = relations(brands, ({ many }) => ({
  videos: many(videoBrand),
  campaigns: many(campaigns),
}));

export type Brand = typeof brands.$inferSelect;

// Videos schema for uploaded and processed videos
export const videos = pgTable("videos", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  filename: text("filename").notNull(),
  url: text("url").notNull(),
  processedUrl: text("processed_url"), // URL to the processed video with overlay
  thumbnailUrl: text("thumbnail_url"),
  overlayPosition: text("overlay_position"), // top-left, top-right, bottom-left, bottom-right
  overlaySize: integer("overlay_size"), // percentage of video size
  brandId: integer("brand_id"),
  createdAt: timestamp("created_at").defaultNow(),
  overlayX: integer("overlay_x").default(20), // X position for custom positioning
  overlayY: integer("overlay_y").default(20), // Y position for custom positioning
  customPositioning: boolean("custom_positioning").default(false), // Whether to use custom positioning
  aiAnalysisStatus: text("ai_analysis_status"), // 'pending', 'processing', 'accepted', 'rejected', 'review', or 'error'
  aiAnalysisReason: text("ai_analysis_reason"), // Human-readable reason for the decision
  aiVerdict: jsonb("ai_verdict"), // Full JSON response from the AI model
  aiReasons: text("ai_reasons").array(), // Array of reasons from the AI
  aiScore: real("ai_score"), // Numerical score for the AI decision
  aiDecision: text("ai_decision"), // 'ACCEPT', 'REJECT', or 'REVIEW'
  aiBorderline: boolean("ai_borderline"), // Whether the decision was borderline
  safetyConfidence: real("safety_confidence"), // Confidence score for safety analysis
  status: text("status").default("processing"), // processing, ready, publishing, published
  externalUrl: text("external_url"), // URL to the published video on YouTube/TikTok
  cleanupAt: timestamp("cleanup_at"), // When to clean up the processed video
});

export const videosRelations = relations(videos, ({ one, many }) => ({
  user: one(users, {
    fields: [videos.userId],
    references: [users.id],
  }),
  brand: one(brands, {
    fields: [videos.brandId],
    references: [brands.id],
  }),
  publishedVideos: many(publishedVideos),
  videoBrand: many(videoBrand),
}));

export const insertVideoSchema = createInsertSchema(videos).omit({
  id: true,
  createdAt: true,
  aiAnalysisStatus: true,
  aiAnalysisReason: true,
  aiVerdict: true,
  aiReasons: true,
  aiScore: true, 
  aiDecision: true,
  aiBorderline: true,
  safetyConfidence: true,
});

export type InsertVideo = z.infer<typeof insertVideoSchema>;
export type Video = typeof videos.$inferSelect;

// Many-to-many relationship between videos and brands
export const videoBrand = pgTable("video_brand", {
  videoId: integer("video_id").notNull(),
  brandId: integer("brand_id").notNull(),
  overlayPosition: text("overlay_position"), // Specific position for this brand
  overlaySize: integer("overlay_size"), // Specific size for this brand
}, (table) => {
  return {
    pk: primaryKey({ columns: [table.videoId, table.brandId] }),
  };
});

export const videoBrandRelations = relations(videoBrand, ({ one }) => ({
  video: one(videos, {
    fields: [videoBrand.videoId],
    references: [videos.id],
  }),
  brand: one(brands, {
    fields: [videoBrand.brandId],
    references: [brands.id],
  }),
}));

// Published videos with platform-specific details
export const publishedVideos = pgTable("published_videos", {
  id: serial("id").primaryKey(),
  videoId: integer("video_id").notNull(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  platform: text("platform").notNull(), // tiktok, youtube, instagram, etc.
  postId: text("post_id").notNull(), // ID of the post on the platform
  postUrl: text("post_url").notNull(), // URL to the post
  views: integer("views").default(0),
  earnings: real("earnings").default(0),
  earningsCents: pgBigInt("earnings_cents", { mode: 'number' }).notNull().default(0),
  status: text("status").default("Active"), // Active, Inactive, Processing
  publishedAt: timestamp("published_at").defaultNow(),
  campaignId: integer("campaign_id"), // Link to a specific campaign if applicable
  fraudFlags: integer("fraud_flags").default(0), // Number of fraud flags raised
  // Sponsor portal linkage
  brandId: integer("brand_id"),
});

export const publishedVideosRelations = relations(publishedVideos, ({ one }) => ({
  video: one(videos, {
    fields: [publishedVideos.videoId],
    references: [videos.id],
  }),
  user: one(users, {
    fields: [publishedVideos.userId],
    references: [users.id],
  }),
  campaign: one(campaigns, {
    fields: [publishedVideos.campaignId],
    references: [campaigns.id],
  }),
}));

// Auto-posting settings for users
export const autoPostSettings = pgTable("auto_post_settings", {
  userId: integer("user_id").primaryKey(),
  enabled: boolean("enabled").default(false),
  platforms: jsonb("platforms").default({
    youtube: false,
    twitter: false,
    instagram: false,
    tiktok: false,
  }),
  scheduleType: text("schedule_type").default("immediate"), // immediate, scheduled
  scheduledTime: timestamp("scheduled_time"),
  defaultTitle: text("default_title"),
  defaultDescription: text("default_description"),
  defaultHashtags: jsonb("default_hashtags").default([]),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const autoPostSettingsRelations = relations(autoPostSettings, ({ one }) => ({
  user: one(users, {
    fields: [autoPostSettings.userId],
    references: [users.id],
  }),
}));

export const insertAutoPostSettingsSchema = createInsertSchema(autoPostSettings).omit({
  updatedAt: true,
});

export type InsertAutoPostSettings = z.infer<typeof insertAutoPostSettingsSchema>;
export type AutoPostSettingsRecord = typeof autoPostSettings.$inferSelect;

// Fraud detection system
export const fraudDetection = pgTable("fraud_detection", {
  id: serial("id").primaryKey(),
  publishedVideoId: integer("published_video_id").notNull(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(), // 'view_spike', 'engagement_mismatch', 'duplicate_content', etc.
  severity: text("severity").default("medium"), // 'low', 'medium', 'high'
  details: jsonb("details"), // Additional details about the fraud detection
  status: text("status").default("pending"), // 'pending', 'reviewed', 'cleared', 'confirmed'
  reviewedById: integer("reviewed_by_id"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const fraudDetectionRelations = relations(fraudDetection, ({ one }) => ({
  publishedVideo: one(publishedVideos, {
    fields: [fraudDetection.publishedVideoId],
    references: [publishedVideos.id],
  }),
  user: one(users, {
    fields: [fraudDetection.userId],
    references: [users.id],
  }),
  reviewedBy: one(adminUsers, {
    fields: [fraudDetection.reviewedById],
    references: [adminUsers.id],
  }),
}));

export const insertFraudDetectionSchema = createInsertSchema(fraudDetection).omit({
  id: true,
  reviewedById: true,
  reviewedAt: true,
  createdAt: true,
});

export type InsertFraudDetection = z.infer<typeof insertFraudDetectionSchema>;
export type FraudDetection = typeof fraudDetection.$inferSelect;

// Admin action log for audit purposes
export const adminActionLog = pgTable("admin_action_log", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id").notNull(),
  action: text("action").notNull(), // 'payment_validated', 'payment_sent', 'user_suspended', etc.
  entityType: text("entity_type").notNull(), // 'payment', 'user', 'video', etc.
  entityId: integer("entity_id").notNull(),
  details: jsonb("details"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const adminActionLogRelations = relations(adminActionLog, ({ one }) => ({
  admin: one(adminUsers, {
    fields: [adminActionLog.adminId],
    references: [adminUsers.id],
  }),
}));

export const insertAdminActionLogSchema = createInsertSchema(adminActionLog).omit({
  id: true,
  createdAt: true,
});

export type InsertAdminActionLog = z.infer<typeof insertAdminActionLogSchema>;
export type AdminActionLog = typeof adminActionLog.$inferSelect;

// Video with brand information for the frontend
export interface VideoWithBrand {
  id: number;
  title: string;
  description: string;
  url: string;
  thumbnailUrl: string | null;
  filename: string;
  overlayPosition: string | null;
  overlaySize: number | null;
  createdAt: Date | null;
  publishedAt: string;
  postId: string;
  postUrl: string;
  views: number;
  earnings: number;
  status: 'Active' | 'Inactive' | 'Processing';
  brand: Brand;
}

export interface PublishResult {
  id: number;
  postUrl: string;
}

// Enhanced earnings summary with affiliation data
export interface EarningsSummary {
  totalEarnings: number;
  totalViews: number;
  activeVideos: number;
  availableBalance: number;
  earningsChange: number;
  viewsChange: number;
  newVideos: number;
  affiliationEarnings?: number; // Earnings from affiliations
  pendingAffiliationEarnings?: number; // Pending earnings from affiliations
  totalReferrals?: number; // Total number of users referred
  activeReferrals?: number; // Number of active (publishing) referred users
}

// KYC verification status summary
export interface KycStatusSummary {
  status: 'unverified' | 'pending' | 'verified' | 'rejected';
  documents: {
    id: number;
    type: string;
    status: 'pending' | 'approved' | 'rejected';
    rejectionReason?: string;
    submitted: string; // Date
  }[];
  rejectionReason?: string;
  verifiedAt?: string; // Date
}

// User profile with connected accounts and referral data
export interface UserProfile {
  id: number;
  username: string;
  email: string;
  displayName?: string;
  profilePicture?: string;
  referralCode?: string;
  connectedAccounts: {
    platform: string;
    username?: string;
    isConnected: boolean;
    connectedAt?: string;
  }[];
  kycStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
  createdAt: string;
  stats: {
    totalVideos: number;
    publishedVideos: number;
    totalViews: number;
    totalEarnings: number;
  };
  autoPostSettings?: AutoPostSettings;
  isApproved: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  approvedCategory?: string;
  rejectionReason?: string;
  approvedAt?: string;
  socialData?: Record<string, SocialData>;
}

// Auto-posting configuration for social media platforms
export interface AutoPostSettings {
  enabled: boolean;
  platforms: {
    youtube: boolean;
    twitter: boolean;
    instagram: boolean;
    tiktok: boolean;
  };
  scheduleType: 'immediate' | 'scheduled';
  scheduledTime?: string; // ISO format date string for scheduled posts
  defaultTitle?: string;
  defaultDescription?: string;
  defaultHashtags?: string[];
}

// Payment method details for each type
export interface PayPalDetails {
  email: string;
  verified: boolean;
}

export interface CryptoDetails {
  walletAddress: string;
  currency: string; // 'BTC', 'ETH', etc.
  provider: 'metamask' | 'manual';
}

export interface CasinoDetails {
  casinoName: string; // 'Stake', 'Rainbet', etc.
  username: string;
  verified: boolean;
}

// Payment methods with type-specific details
export interface PaymentMethodDetails {
  id: number;
  userId: number;
  type: 'paypal' | 'crypto' | 'casino';
  name: string;
  isDefault: boolean;
  isVerified: boolean;
  createdAt: string;
  details: PayPalDetails | CryptoDetails | CasinoDetails;
}

// Admin user schema for administrative access
export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name"),
  role: text("role").default("admin").notNull(), // 'owner', 'admin', 'support'
  createdAt: timestamp("created_at").defaultNow(),
  lastLogin: timestamp("last_login"),
  status: text("status").default("active"),
});

export const insertAdminUserSchema = createInsertSchema(adminUsers).omit({
  id: true,
  passwordHash: true,
  createdAt: true,
  lastLogin: true,
  status: true,
}).extend({
  password: z.string().min(8, "Admin password must be at least 8 characters"),
});

export type InsertAdminUser = z.infer<typeof insertAdminUserSchema>;
export type AdminUser = typeof adminUsers.$inferSelect;
export type AdminRole = 'owner' | 'admin' | 'support';

// Payment records schema for tracking payments to creators
export const paymentRecords = pgTable("payment_records", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  brandId: integer("brand_id").notNull(),
  amount: real("amount").notNull(),
  status: text("status").default("pending").notNull(), // 'pending', 'validated', 'paid', 'cancelled'
  notes: text("notes"),
  paymentMethod: text("payment_method"),
  paidAt: timestamp("paid_at"),
  paidByAdminId: integer("paid_by_admin_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const paymentRecordsRelations = relations(paymentRecords, ({ one }) => ({
  user: one(users, {
    fields: [paymentRecords.userId],
    references: [users.id],
  }),
  brand: one(brands, {
    fields: [paymentRecords.brandId],
    references: [brands.id],
  }),
  paidByAdmin: one(adminUsers, {
    fields: [paymentRecords.paidByAdminId],
    references: [adminUsers.id],
  }),
}));

export const insertPaymentRecordSchema = createInsertSchema(paymentRecords).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  paidAt: true,
  paidByAdminId: true,
});

export type InsertPaymentRecord = z.infer<typeof insertPaymentRecordSchema>;
export type PaymentRecord = typeof paymentRecords.$inferSelect;

// Payment summary by brand for admin dashboard
export interface UserPaymentSummary {
  userId: number;
  username: string;
  email: string;
  displayName: string | null;
  totalOwed: number;
  brandPayments: {
    brandId: number;
    brandName: string;
    amountOwed: number;
  }[];
}

// Admin dashboard summary
export interface AdminDashboardSummary {
  totalCreators: number;
  totalPaymentsSent: number;
  pendingPayments: number;
  activeSponsors: number;
  fraudAlerts: number;
  recentActivity: {
    type: string;
    description: string;
    timestamp: string;
    adminName: string;
  }[];
}

// Sponsor summary for admin dashboard
export interface SponsorSummary {
  id: number;
  name: string;
  logoUrl: string;
  status: string;
  videosGenerated: number;
  totalViews: number;
  totalEngagement: number;
  activeCampaigns: number;
}

// Fraud detection summary
export interface FraudDetectionSummary {
  id: number;
  userId: number;
  username: string;
  publishedVideoId: number;
  videoTitle: string;
  type: string;
  severity: string;
  status: string;
  createdAt: string;
  details: any;
}

// Campaign summary
export interface CampaignSummary {
  id: number;
  name: string;
  brandId: number;
  brandName: string;
  startDate: string;
  endDate: string;
  status: string;
  videosGenerated: number;
  totalViews: number;
  budget: number;
  spent: number;
}

// User management summary
export interface UserManagementSummary {
  id: number;
  username: string;
  email: string;
  displayName: string;
  status: string;
  createdAt: string;
  totalVideos: number;
  totalEarnings: number;
  stripeAccountId: string;
  kycStatus: string;
  fraudFlags: number;
}

// Payment requests schema for Stripe cashouts
export const paymentRequests = pgTable("payment_requests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  amount: real("amount").notNull(),
  status: text("status").default("pending").notNull(), // 'pending', 'confirmed', 'rejected'
  processedAt: timestamp("processed_at"),
  processedByAdminId: integer("processed_by_admin_id"),
  stripeAccountId: text("stripe_account_id"),
  stripeTransferId: text("stripe_transfer_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  foreignKey({
    columns: [table.userId],
    foreignColumns: [users.id],
    name: "payment_requests_user_id_fkey"
  }),
  foreignKey({
    columns: [table.processedByAdminId],
    foreignColumns: [adminUsers.id],
    name: "payment_requests_processed_by_admin_id_fkey"
  })
]);

export type PaymentRequestDetails = {
  snapshotAt: string;
  videos: Array<{
    publishedVideoId: number;
    platform: string;
    views: number;
    likes: number;
    comments: number;
    engagement: number;
    flagged: boolean;
  }>;
};

// Ajouter la table des catégories de créateurs
export const creatorCategories = pgTable("creator_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type CreatorCategory = typeof creatorCategories.$inferSelect;

// Ajouter l'interface pour les données sociales
export interface SocialData {
  username: string;
  platformId: string;
  followers: number;
  profileUrl: string;
  thumbnails?: string[];
  lastUpdated: string;
}

// Ajouter l'interface pour les créateurs en attente de validation
export interface PendingCreator {
  id: number;
  username: string;
  email: string;
  displayName?: string;
  profilePicture?: string;
  createdAt: string;
  socialData: Record<string, SocialData>;
  connectedPlatforms: string[];
}

// AI Prompts for brand validation
export const aiPrompts = pgTable("ai_prompts", {
  id: serial("id").primaryKey(),
  brandId: integer("brand_id").notNull(),
  prompt: text("prompt").notNull(),
  isActive: boolean("is_active").default(true),
  type: text("type").default("validation").notNull(), // validation, content-generation, etc.
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdByAdminId: integer("created_by_admin_id"),
});

export const aiPromptsRelations = relations(aiPrompts, ({ one }) => ({
  brand: one(brands, {
    fields: [aiPrompts.brandId],
    references: [brands.id],
  }),
  createdBy: one(adminUsers, {
    fields: [aiPrompts.createdByAdminId],
    references: [adminUsers.id],
  }),
}));

export const insertAiPromptSchema = createInsertSchema(aiPrompts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAiPrompt = z.infer<typeof insertAiPromptSchema>;
export type AiPrompt = typeof aiPrompts.$inferSelect;

export const sponsors = pgTable('sponsors', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  prompt: text('prompt').notNull(),
  logoUrl: varchar('logo_url', { length: 500 }),
  overlayGifUrl: varchar('overlay_gif_url', { length: 500 }), // Nouveau champ pour les GIF animés
  bannedWords: text('banned_words'), // JSON array
  requiredVisuals: text('required_visuals'), // JSON array
  active: boolean('active').default(true).notNull(),
  bonus: varchar('bonus', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Brand portal access codes for sponsor login
export const brandPortalCodes = pgTable("brand_portal_codes", {
  id: serial("id").primaryKey(),
  brandId: integer("brand_id").notNull().references(() => brands.id, { onDelete: 'cascade' }),
  code: text("code").notNull().unique(),
  hash: text("hash").notNull(),
  expiresAt: timestamp("expires_at"),
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdByAdminId: integer("created_by_admin_id").references(() => adminUsers.id),
  isActive: boolean("is_active").default(true).notNull(),
});

export const brandPortalCodesRelations = relations(brandPortalCodes, ({ one }) => ({
  brand: one(brands, {
    fields: [brandPortalCodes.brandId],
    references: [brands.id],
  }),
  createdBy: one(adminUsers, {
    fields: [brandPortalCodes.createdByAdminId],
    references: [adminUsers.id],
  }),
}));

export const insertBrandPortalCodeSchema = createInsertSchema(brandPortalCodes).omit({
  id: true,
  createdAt: true,
});

export type InsertBrandPortalCode = z.infer<typeof insertBrandPortalCodeSchema>;
export type BrandPortalCode = typeof brandPortalCodes.$inferSelect;
