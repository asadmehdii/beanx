CREATE TABLE "admin_action_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"admin_id" integer NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" integer NOT NULL,
	"details" jsonb,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "affiliation_stats" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"total_referrals" integer DEFAULT 0,
	"active_referrals" integer DEFAULT 0,
	"total_earnings" real DEFAULT 0,
	"pending_earnings" real DEFAULT 0,
	"last_earnings_update" timestamp DEFAULT now(),
	CONSTRAINT "affiliation_stats_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "auto_post_settings" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false,
	"platforms" jsonb DEFAULT '{"youtube":false,"twitter":false,"instagram":false,"tiktok":false}'::jsonb,
	"schedule_type" text DEFAULT 'immediate',
	"scheduled_time" timestamp,
	"default_title" text,
	"default_description" text,
	"default_hashtags" jsonb DEFAULT '[]'::jsonb,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "bot_execution_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"start_time" timestamp DEFAULT now(),
	"end_time" timestamp,
	"status" text DEFAULT 'pending',
	"videos_processed" integer DEFAULT 0,
	"views_updated" integer DEFAULT 0,
	"earnings_updated" numeric DEFAULT '0',
	"errors" text,
	"details" jsonb
);
--> statement-breakpoint
CREATE TABLE "bot_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"is_active" boolean DEFAULT true,
	"refresh_interval" integer DEFAULT 3600,
	"last_run" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "campaign_metrics" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"date" timestamp DEFAULT now(),
	"videos_generated" integer DEFAULT 0,
	"total_views" integer DEFAULT 0,
	"total_engagement" integer DEFAULT 0,
	"total_earnings" real DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"brand_id" integer NOT NULL,
	"description" text,
	"start_date" timestamp,
	"end_date" timestamp,
	"budget" real,
	"status" text DEFAULT 'active',
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	"required_category" text
);
--> statement-breakpoint
CREATE TABLE "creator_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "creator_categories_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "fraud_detection" (
	"id" serial PRIMARY KEY NOT NULL,
	"published_video_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"type" text NOT NULL,
	"severity" text DEFAULT 'medium',
	"details" jsonb,
	"status" text DEFAULT 'pending',
	"reviewed_by_id" integer,
	"reviewed_at" timestamp,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "kyc_documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"document_type" text NOT NULL,
	"file_url" text NOT NULL,
	"status" text DEFAULT 'pending',
	"rejection_reason" text,
	"submitted_at" timestamp DEFAULT now(),
	"reviewed_at" timestamp,
	"reviewed_by_id" integer
);
--> statement-breakpoint
CREATE TABLE "payment_methods" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"type" text NOT NULL,
	"name" text NOT NULL,
	"details" jsonb NOT NULL,
	"is_default" boolean DEFAULT false,
	"is_verified" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "payment_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"amount" real NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"processed_at" timestamp,
	"processed_by_admin_id" integer,
	"stripe_account_id" text,
	"stripe_transfer_id" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "referral_earnings" (
	"id" serial PRIMARY KEY NOT NULL,
	"affiliate_id" integer NOT NULL,
	"referred_id" integer NOT NULL,
	"published_video_id" integer NOT NULL,
	"amount" real NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"paid_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "sessions" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "sessions" CASCADE;--> statement-breakpoint
ALTER TABLE "admin_users" DROP CONSTRAINT "admin_users_username_key";--> statement-breakpoint
ALTER TABLE "admin_users" DROP CONSTRAINT "admin_users_email_key";--> statement-breakpoint
ALTER TABLE "payment_records" DROP CONSTRAINT "payment_records_user_id_fkey";
--> statement-breakpoint
ALTER TABLE "payment_records" DROP CONSTRAINT "payment_records_brand_id_fkey";
--> statement-breakpoint
ALTER TABLE "payment_records" DROP CONSTRAINT "payment_records_paid_by_admin_id_fkey";
--> statement-breakpoint
ALTER TABLE "published_videos" ALTER COLUMN "platform" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "published_videos" ALTER COLUMN "platform" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "published_videos" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ALTER COLUMN "logo_url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ALTER COLUMN "payout_per_million" SET DEFAULT 100000;--> statement-breakpoint
ALTER TABLE "brands" ALTER COLUMN "payout_per_million" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "videos" ALTER COLUMN "overlay_position" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "videos" ALTER COLUMN "overlay_size" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "videos" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_records" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "payment_records" ALTER COLUMN "updated_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "admin_users" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "video_brand" ADD CONSTRAINT "video_brand_video_id_brand_id_pk" PRIMARY KEY("video_id","brand_id");--> statement-breakpoint
ALTER TABLE "published_videos" ADD COLUMN "campaign_id" integer;--> statement-breakpoint
ALTER TABLE "published_videos" ADD COLUMN "fraud_flags" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "ai_prompt" text;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "status" text DEFAULT 'active';--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "created_at" timestamp DEFAULT now();--> statement-breakpoint
ALTER TABLE "video_brand" ADD COLUMN "overlay_position" text;--> statement-breakpoint
ALTER TABLE "video_brand" ADD COLUMN "overlay_size" integer;--> statement-breakpoint
ALTER TABLE "connected_accounts" ADD COLUMN "token_secret" text;--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN "processed_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role" text DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "stripe_account_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "stripe_account_status" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "stripe_onboarding_complete" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_approved" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "approval_status" text DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "approved_category" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rejection_reason" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "approved_at" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "approved_by_admin_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "social_data" jsonb DEFAULT '{}'::jsonb;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_processed_by_admin_id_fkey" FOREIGN KEY ("processed_by_admin_id") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_brand" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "videos" DROP COLUMN "overlay_x";--> statement-breakpoint
ALTER TABLE "videos" DROP COLUMN "overlay_y";--> statement-breakpoint
ALTER TABLE "videos" DROP COLUMN "custom_positioning";--> statement-breakpoint
ALTER TABLE "admin_users" ADD CONSTRAINT "admin_users_username_unique" UNIQUE("username");--> statement-breakpoint
ALTER TABLE "admin_users" ADD CONSTRAINT "admin_users_email_unique" UNIQUE("email");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_referral_code_unique" UNIQUE("referral_code");