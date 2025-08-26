import { db } from '../server/db';
import { users } from '../shared/schema';
import { eq } from 'drizzle-orm';

async function testUserValidation() {
  try {
    console.log('Testing user validation...');

    // 1. Récupérer un utilisateur de test
    const testUser = await db.select().from(users).where(eq(users.username, 'testuser')).limit(1);

    if (testUser.length === 0) {
      console.log('❌ Test user not found');
      return;
    }

    const user = testUser[0];
    console.log(`Found test user: ${user.username} (ID: ${user.id})`);
    console.log('Current validation status:', {
      isApproved: user.isApproved,
      approvalStatus: user.approvalStatus
    });

    // 2. Mettre à jour le statut de validation
    const updatedUser = await db.update(users)
      .set({
        isApproved: true,
        approvalStatus: 'approved',
        approvedCategory: 'Gaming',
        approvedAt: new Date(),
        approvedByAdminId: 1, // Assuming admin ID 1
      })
      .where(eq(users.id, user.id))
      .returning();

    if (updatedUser.length > 0) {
      console.log('✅ User validation updated successfully!');
      console.log('New validation status:', {
        isApproved: updatedUser[0].isApproved,
        approvalStatus: updatedUser[0].approvalStatus,
        approvedCategory: updatedUser[0].approvedCategory,
        approvedAt: updatedUser[0].approvedAt
      });
    } else {
      console.log('❌ Failed to update user validation');
    }

  } catch (error) {
    console.error('❌ Error testing user validation:', error);
  } finally {
    process.exit(0);
  }
}

testUserValidation(); 
 
 
 
 