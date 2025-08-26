import { db } from "../server/db";
import { adminUsers } from "../shared/schema";
import { hashPassword } from "../server/admin-auth";
import { eq } from "drizzle-orm";

async function updateAdminPassword() {
  try {
    // Create new secure password
    const newPassword = "ClipCashAdmin123$";
    const hashedPassword = await hashPassword(newPassword);
    
    // Update the owner admin's password
    await db.update(adminUsers)
      .set({ passwordHash: hashedPassword })
      .where(eq(adminUsers.username, "admin"));
    
    console.log("Admin password updated successfully!");
    console.log("New password:", newPassword);
    process.exit(0);
  } catch (error) {
    console.error("Error updating admin password:", error);
    process.exit(1);
  }
}

updateAdminPassword();