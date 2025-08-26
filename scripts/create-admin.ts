import { db } from "../server/db";
import { adminUsers } from "../shared/schema";
import { hashPassword } from "../server/admin-auth";

async function createInitialAdmin() {
  try {
    // Check if an owner admin already exists
    const existingOwner = await db.query.adminUsers.findFirst({
      where: (admins) => {
        return admins.role === 'owner'
      }
    });

    if (existingOwner) {
      console.log("Owner admin already exists:", existingOwner.username);
      process.exit(0);
    }

    // Create the owner admin
    const hashedPassword = await hashPassword("admin123"); // Default password, should be changed
    
    const [admin] = await db
      .insert(adminUsers)
      .values({
        username: "admin",
        email: "admin@clipcash.com",
        passwordHash: hashedPassword,
        displayName: "System Admin",
        role: "owner",
        status: "active"
      })
      .returning();

    console.log("Created admin user:", admin.username);
    console.log("Default password: admin123 (please change after first login)");
    process.exit(0);
  } catch (error) {
    console.error("Error creating admin user:", error);
    process.exit(1);
  }
}

createInitialAdmin();