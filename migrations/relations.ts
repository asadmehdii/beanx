import { relations } from "drizzle-orm/relations";
import { users, paymentRecords, brands, adminUsers } from "./schema";

export const paymentRecordsRelations = relations(paymentRecords, ({one}) => ({
	user: one(users, {
		fields: [paymentRecords.userId],
		references: [users.id]
	}),
	brand: one(brands, {
		fields: [paymentRecords.brandId],
		references: [brands.id]
	}),
	adminUser: one(adminUsers, {
		fields: [paymentRecords.paidByAdminId],
		references: [adminUsers.id]
	}),
}));

export const usersRelations = relations(users, ({many}) => ({
	paymentRecords: many(paymentRecords),
}));

export const brandsRelations = relations(brands, ({many}) => ({
	paymentRecords: many(paymentRecords),
}));

export const adminUsersRelations = relations(adminUsers, ({many}) => ({
	paymentRecords: many(paymentRecords),
}));