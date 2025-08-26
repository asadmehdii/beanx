import { db } from '../server/db';
import { users } from '../shared/schema';
import { eq, isNull } from 'drizzle-orm';

async function updateApprovalStatus() {
  try {
    console.log('Updating approval status for existing users...');

    // Trouver tous les utilisateurs sans statut d'approbation
    const usersWithoutStatus = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      approvalStatus: users.approvalStatus,
      isApproved: users.isApproved
    })
    .from(users)
    .where(
      isNull(users.approvalStatus)
    );

    console.log(`Found ${usersWithoutStatus.length} users without approval status`);

    // Mettre à jour chaque utilisateur
    for (const user of usersWithoutStatus) {
      console.log(`Updating user ${user.username} (${user.email})`);
      
      await db.update(users)
        .set({
          approvalStatus: 'pending',
          isApproved: false
        })
        .where(eq(users.id, user.id));
    }

    console.log('Update completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Error updating approval status:', error);
    process.exit(1);
  }
}

updateApprovalStatus(); 
 
 
 
 