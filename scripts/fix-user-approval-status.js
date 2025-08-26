import dotenv from 'dotenv';
dotenv.config();

import { db } from '../server/db.js';
import { users } from '../shared/schema.js';
import { eq, isNull, or } from 'drizzle-orm';

async function fixUserApprovalStatus() {
  try {
    console.log('Fetching users with missing approval status...');
    
    // Récupérer tous les utilisateurs qui n'ont pas de statut d'approbation défini
    const usersToFix = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      isApproved: users.isApproved,
      approvalStatus: users.approvalStatus
    })
    .from(users)
    .where(
      or(
        isNull(users.approvalStatus),
        isNull(users.isApproved)
      )
    );
    
    console.log(`Found ${usersToFix.length} users with missing approval status`);
    
    // Mettre à jour chaque utilisateur
    for (const user of usersToFix) {
      console.log(`Fixing user ${user.username} (ID: ${user.id})`);
      
      await db.update(users)
        .set({
          isApproved: false,
          approvalStatus: 'pending'
        })
        .where(eq(users.id, user.id));
      
      console.log(`✅ User ${user.username} updated successfully`);
    }
    
    console.log('All users have been fixed!');
    
    // Vérifier que tous les utilisateurs ont maintenant un statut d'approbation
    const checkUsers = await db.select({
      count: users.id
    })
    .from(users)
    .where(
      or(
        isNull(users.approvalStatus),
        isNull(users.isApproved)
      )
    );
    
    console.log(`Users still missing approval status: ${checkUsers[0]?.count || 0}`);
    
  } catch (error) {
    console.error('Error fixing user approval status:', error);
  } finally {
    process.exit(0);
  }
}

fixUserApprovalStatus(); 