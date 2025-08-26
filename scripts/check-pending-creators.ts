import dotenv from 'dotenv';
dotenv.config();

import { db } from '../server/db';
import { users } from '../shared/schema';
import { and, eq, or, isNull, sql } from 'drizzle-orm';

async function checkPendingCreators() {
  try {
    console.log('Fetching pending creators...');
    
    // Récupérer tous les utilisateurs qui sont en attente de validation
    // ou qui n'ont pas encore de statut d'approbation défini
    // ou qui ne sont pas encore approuvés
    const pendingCreators = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      displayName: users.displayName,
      createdAt: users.createdAt,
      approvalStatus: users.approvalStatus,
      approvedCategory: users.approvedCategory,
      rejectionReason: users.rejectionReason,
      isApproved: users.isApproved,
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
    .orderBy(users.createdAt);
    
    console.log(`Found ${pendingCreators.length} pending creators`);
    
    // Afficher les créateurs en attente
    pendingCreators.forEach((creator, index) => {
      console.log(`\n--- Creator ${index + 1} ---`);
      console.log(JSON.stringify(creator, null, 2));
    });
    
  } catch (error) {
    console.error('Error checking pending creators:', error);
  } finally {
    process.exit(0);
  }
}

checkPendingCreators(); 