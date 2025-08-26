import { pgTable, serial, integer, text, real, timestamp, unique, varchar, jsonb, json, boolean, foreignKey } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const publishedVideos = pgTable("published_videos", {
	id: serial().primaryKey().notNull(),
	videoId: integer("video_id").notNull(),
	title: text().notNull(),
	description: text(),
	platform: text().default('tiktok'),
	postId: text("post_id").notNull(),
	postUrl: text("post_url").notNull(),
	views: integer().default(0),
	earnings: real().default(0),
	status: text().default('Active'),
	publishedAt: timestamp("published_at", { mode: 'string' }).defaultNow(),
	userId: integer("user_id"),
});

export const brands = pgTable("brands", {
	id: serial().primaryKey().notNull(),
	name: text().notNull(),
	logoUrl: text("logo_url").notNull(),
	payoutPerMillion: integer("payout_per_million").notNull(),
	bonus: text(),
	tag: text(),
});

export const videoBrand = pgTable("video_brand", {
	id: serial().primaryKey().notNull(),
	videoId: integer("video_id").notNull(),
	brandId: integer("brand_id").notNull(),
});

export const connectedAccounts = pgTable("connected_accounts", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	platform: varchar({ length: 50 }).notNull(),
	platformUserId: varchar("platform_user_id", { length: 255 }).notNull(),
	accessToken: text("access_token"),
	refreshToken: text("refresh_token"),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	profileData: jsonb("profile_data"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("connected_accounts_user_id_platform_key").on(table.userId, table.platform),
]);

export const sessions = pgTable("sessions", {
	sid: varchar().primaryKey().notNull(),
	sess: json().notNull(),
	expire: timestamp({ precision: 6, mode: 'string' }).notNull(),
});

export const videos = pgTable("videos", {
	id: serial().primaryKey().notNull(),
	filename: text().notNull(),
	url: text().notNull(),
	processedUrl: text("processed_url"),
	thumbnailUrl: text("thumbnail_url"),
	overlayPosition: text("overlay_position").default('top-right'),
	overlaySize: integer("overlay_size").default(20),
	brandId: integer("brand_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	userId: integer("user_id"),
	overlayX: integer("overlay_x"),
	overlayY: integer("overlay_y"),
	customPositioning: boolean("custom_positioning").default(false),
});

export const paymentRecords = pgTable("payment_records", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	brandId: integer("brand_id").notNull(),
	amount: real().notNull(),
	status: text().default('pending').notNull(),
	notes: text(),
	paymentMethod: text("payment_method"),
	paidAt: timestamp("paid_at", { mode: 'string' }),
	paidByAdminId: integer("paid_by_admin_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "payment_records_user_id_fkey"
		}),
	foreignKey({
			columns: [table.brandId],
			foreignColumns: [brands.id],
			name: "payment_records_brand_id_fkey"
		}),
	foreignKey({
			columns: [table.paidByAdminId],
			foreignColumns: [adminUsers.id],
			name: "payment_records_paid_by_admin_id_fkey"
		}),
]);

export const adminUsers = pgTable("admin_users", {
	id: serial().primaryKey().notNull(),
	username: text().notNull(),
	email: text().notNull(),
	passwordHash: text("password_hash").notNull(),
	displayName: text("display_name"),
	role: text().default('admin').notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	lastLogin: timestamp("last_login", { mode: 'string' }),
	status: text().default('active'),
}, (table) => [
	unique("admin_users_username_key").on(table.username),
	unique("admin_users_email_key").on(table.email),
]);

export const users = pgTable("users", {
	id: serial().primaryKey().notNull(),
	username: text().notNull(),
	passwordHash: text("password_hash").notNull(),
	email: text().notNull(),
	displayName: text("display_name"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	lastLogin: timestamp("last_login", { mode: 'string' }),
	status: text().default('active'),
	isTest: boolean("is_test").default(false),
	profilePicture: text("profile_picture"),
	kycStatus: text("kyc_status").default('unverified'),
	kycVerifiedAt: timestamp("kyc_verified_at", { mode: 'string' }),
	kycRejectionReason: text("kyc_rejection_reason"),
	referralCode: text("referral_code"),
	referredById: integer("referred_by_id"),
	referralRegisteredAt: timestamp("referral_registered_at", { mode: 'string' }),
}, (table) => [
	unique("users_username_unique").on(table.username),
	unique("users_email_unique").on(table.email),
]);
