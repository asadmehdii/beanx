import { db } from '../server/db';
import { users } from '../shared/schema';
import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';

async function createTestPendingUsers() {
  try {
    console.log('Creating test pending users...');

    const testUsers = [
      {
        username: 'gamingcreator',
        email: 'gaming@test.com',
        displayName: 'Gaming Creator',
        passwordHash: await bcrypt.hash('test123', 10),
        approvalStatus: 'pending',
        role: 'user',
        status: 'active',
      },
      {
        username: 'lifestylecreator',
        email: 'lifestyle@test.com',
        displayName: 'Lifestyle Creator',
        passwordHash: await bcrypt.hash('test123', 10),
        approvalStatus: 'pending',
        role: 'user',
        status: 'active',
      },
      {
        username: 'techcreator',
        email: 'tech@test.com',
        displayName: 'Tech Creator',
        passwordHash: await bcrypt.hash('test123', 10),
        approvalStatus: 'pending',
        role: 'user',
        status: 'active',
      },
      {
        username: 'entertainmentcreator',
        email: 'entertainment@test.com',
        displayName: 'Entertainment Creator',
        passwordHash: await bcrypt.hash('test123', 10),
        approvalStatus: 'pending',
        role: 'user',
        status: 'active',
      },
      {
        username: 'educationcreator',
        email: 'education@test.com',
        displayName: 'Education Creator',
        passwordHash: await bcrypt.hash('test123', 10),
        approvalStatus: 'pending',
        role: 'user',
        status: 'active',
      },
    ];

    for (const userData of testUsers) {
      try {
        const existingUser = await db.select().from(users).where(eq(users.username, userData.username)).limit(1);
        
        if (existingUser.length === 0) {
          await db.insert(users).values(userData);
          console.log(`✅ Created pending user: ${userData.username}`);
        } else {
          // Update existing user to pending status
          await db.update(users)
            .set({ approvalStatus: 'pending' })
            .where(eq(users.username, userData.username));
          console.log(`✅ Updated user to pending: ${userData.username}`);
        }
      } catch (error) {
        console.error(`❌ Error creating user ${userData.username}:`, error);
      }
    }

    console.log('✅ Test pending users created/updated successfully!');
    console.log('\nTest users created:');
    testUsers.forEach(user => {
      console.log(`- ${user.username} (${user.email}) - Status: pending`);
    });

  } catch (error) {
    console.error('❌ Error creating test pending users:', error);
  } finally {
    process.exit(0);
  }
}

createTestPendingUsers(); 