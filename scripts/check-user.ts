import dotenv from 'dotenv';
dotenv.config();

import { db } from '../server/db';
import { users } from '../shared/schema';
import { eq } from 'drizzle-orm';

async function checkUser(username: string) {
  try {
    console.log(`Checking user with username: ${username}`);
    
    const user = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      displayName: users.displayName,
      isApproved: users.isApproved,
      approvalStatus: users.approvalStatus,
      createdAt: users.createdAt
    })
    .from(users)
    .where(eq(users.username, username));
    
    if (user.length === 0) {
      console.log(`User with username ${username} not found`);
      return;
    }
    
    console.log('User found:');
    console.log(JSON.stringify(user[0], null, 2));
    
  } catch (error) {
    console.error('Error checking user:', error);
  } finally {
    process.exit(0);
  }
}

// Prendre le nom d'utilisateur en argument de ligne de commande
const username = process.argv[2];

if (!username) {
  console.error('Please provide a username as argument');
  process.exit(1);
}

checkUser(username); 