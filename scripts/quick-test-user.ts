import bcrypt from "bcrypt";
import { db } from "../server/db";
import { users } from "../shared/schema";

async function hashPassword(password: string): Promise<string> {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
}

async function createTestUser() {
  try {
    // Create a simple password hash
    const passwordHash = await hashPassword("test123");
    
    console.log("Created password hash:", passwordHash);
    
    // Insert test user
    await db.insert(users).values({
      username: "test3",
      email: "test3@example.com",
      displayName: "Test User 3",
      passwordHash: passwordHash,
      status: "active",
      createdAt: new Date()
    });
    
    console.log("Test user created successfully with username: test3, password: test123");
  } catch (error) {
    console.error("Error creating test user:", error);
  }
}

createTestUser();