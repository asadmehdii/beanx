-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE TABLE "published_videos" (
	"id" serial PRIMARY KEY NOT NULL,
	"video_id" integer NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"platform" text DEFAULT 'tiktok',
	"post_id" text NOT NULL,
	"post_url" text NOT NULL,
	"views" integer DEFAULT 0,
	"earnings" real DEFAULT 0,
	"status" text DEFAULT 'Active',
	"published_at" timestamp DEFAULT now(),
	"user_id" integer
);
--> statement-breakpoint
CREATE TABLE "brands" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"logo_url" text NOT NULL,
	"payout_per_million" integer NOT NULL,
	"bonus" text,
	"tag" text
);
--> statement-breakpoint
CREATE TABLE "video_brand" (
	"id" serial PRIMARY KEY NOT NULL,
	"video_id" integer NOT NULL,
	"brand_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "connected_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"platform" varchar(50) NOT NULL,
	"platform_user_id" varchar(255) NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"expires_at" timestamp,
	"profile_data" jsonb,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "connected_accounts_user_id_platform_key" UNIQUE("user_id","platform")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" json NOT NULL,
	"expire" timestamp(6) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "videos" (
	"id" serial PRIMARY KEY NOT NULL,
	"filename" text NOT NULL,
	"url" text NOT NULL,
	"thumbnail_url" text,
	"overlay_position" text DEFAULT 'top-right',
	"overlay_size" integer DEFAULT 20,
	"brand_id" integer,
	"created_at" timestamp DEFAULT now(),
	"user_id" integer,
	"overlay_x" integer,
	"overlay_y" integer,
	"custom_positioning" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "payment_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"brand_id" integer NOT NULL,
	"amount" real NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"notes" text,
	"payment_method" text,
	"paid_at" timestamp,
	"paid_by_admin_id" integer,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text,
	"role" text DEFAULT 'admin' NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"last_login" timestamp,
	"status" text DEFAULT 'active',
	CONSTRAINT "admin_users_username_key" UNIQUE("username"),
	CONSTRAINT "admin_users_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"email" text NOT NULL,
	"display_name" text,
	"created_at" timestamp DEFAULT now(),
	"last_login" timestamp,
	"status" text DEFAULT 'active',
	"is_test" boolean DEFAULT false,
	"profile_picture" text,
	"kyc_status" text DEFAULT 'unverified',
	"kyc_verified_at" timestamp,
	"kyc_rejection_reason" text,
	"referral_code" text,
	"referred_by_id" integer,
	"referral_registered_at" timestamp,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "payment_records" ADD CONSTRAINT "payment_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_records" ADD CONSTRAINT "payment_records_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_records" ADD CONSTRAINT "payment_records_paid_by_admin_id_fkey" FOREIGN KEY ("paid_by_admin_id") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;
*/