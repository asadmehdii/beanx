import { db } from '../server/db';
import { users } from '../shared/schema';
import { eq } from 'drizzle-orm';

async function testApproveUser() {
  try {
    console.log('Testing user approval...');

    // Get a pending user
    const pendingUser = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      approvalStatus: users.approvalStatus,
    })
    .from(users)
    .where(eq(users.approvalStatus, 'pending'))
    .limit(1);

    if (pendingUser.length === 0) {
      console.log('❌ No pending users found');
      return;
    }

    const user = pendingUser[0];
    console.log(`Found pending user: ${user.username} (ID: ${user.id})`);

    // Approve the user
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
      console.log('✅ User approved successfully!');
      console.log('Updated user:', updatedUser[0]);
    } else {
      console.log('❌ Failed to approve user');
    }

  } catch (error) {
    console.error('❌ Error testing user approval:', error);
  } finally {
    process.exit(0);
  }
}

testApproveUser(); 