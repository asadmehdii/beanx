import dotenv from 'dotenv';
dotenv.config();

import { db } from '../server/db';
import { users } from '../shared/schema';
import { and, eq, or, isNull, desc, sql } from 'drizzle-orm';

async function debugPendingCreators() {
  try {
    console.log('Debugging pending creators query...');
    
    // Récupérer tous les utilisateurs
    const allUsers = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      isApproved: users.isApproved,
      approvalStatus: users.approvalStatus,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));
    
    console.log(`Found ${allUsers.length} total users in database`);
    
    // Récupérer les utilisateurs qui devraient être en attente
    const pendingCreators = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      isApproved: users.isApproved,
      approvalStatus: users.approvalStatus,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(
      and(
        eq(users.role, 'user'), // Seulement les utilisateurs (pas les admins)
        or(
          eq(users.approvalStatus, 'pending'),
          isNull(users.approvalStatus),
          eq(users.isApproved, false),
          sql`${users.isApproved} IS NULL` // Inclure aussi les utilisateurs où isApproved est NULL
        )
      )
    )
    .orderBy(desc(users.createdAt));
    
    console.log(`Found ${pendingCreators.length} pending creators`);
    
    // Afficher tous les utilisateurs
    console.log('\n--- All Users ---');
    allUsers.forEach((user, index) => {
      console.log(`\n[${index + 1}] User ID: ${user.id}`);
      console.log(`Username: ${user.username}`);
      console.log(`Email: ${user.email}`);
      console.log(`Role: ${user.role}`);
      console.log(`isApproved: ${user.isApproved === null ? 'NULL' : user.isApproved}`);
      console.log(`approvalStatus: ${user.approvalStatus || 'NULL'}`);
      console.log(`createdAt: ${user.createdAt}`);
    });
    
    // Afficher les utilisateurs en attente
    console.log('\n--- Pending Creators ---');
    pendingCreators.forEach((user, index) => {
      console.log(`\n[${index + 1}] User ID: ${user.id}`);
      console.log(`Username: ${user.username}`);
      console.log(`Email: ${user.email}`);
      console.log(`Role: ${user.role}`);
      console.log(`isApproved: ${user.isApproved === null ? 'NULL' : user.isApproved}`);
      console.log(`approvalStatus: ${user.approvalStatus || 'NULL'}`);
      console.log(`createdAt: ${user.createdAt}`);
      console.log(`Should be displayed: ${user.role === 'user' && (user.approvalStatus === 'pending' || user.isApproved === false || user.isApproved === null || user.approvalStatus === null)}`);
    });
    
  } catch (error) {
    console.error('Error debugging pending creators:', error);
  } finally {
    process.exit(0);
  }
}

debugPendingCreators(); 