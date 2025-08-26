import { Request, Response, NextFunction } from "express";
import * as bcrypt from "bcrypt";
import { db } from "./db.js";
import { adminUsers } from "../shared/schema.js";
import { eq } from "drizzle-orm";

interface AdminSession {
  id: number;
  username: string;
  email: string;
  displayName?: string | null;
  role: string;
}

/**
 * Hash a password for secure storage
 * @param password The plain text password to hash
 * @returns A string containing the hashed password
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

/**
 * Verify a password against a stored hash
 * @param password The plain text password to verify
 * @param hashedPassword The stored hash to compare against
 * @returns Boolean indicating if password matches
 */
export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

/**
 * Create a new admin user (only for initial setup or by owner)
 * @param req Express request
 * @param res Express response
 */
export async function createAdmin(req: Request, res: Response) {
  try {
    // Verify if the requester is already an owner admin
    const requesterIsOwner = req.session?.admin?.role === 'owner';
    
    // Only allow non-owners to be created by owners
    if (req.body.role === 'owner' && !requesterIsOwner) {
      return res.status(403).json({ message: "Only owners can create other owners" });
    }
    
    // Check if username or email already exists
    const existingAdmin = await db.query.adminUsers.findFirst({
      where: (admins: any) => {
        return eq(admins.username, req.body.username);
      },
    });
    
    if (existingAdmin) {
      return res.status(400).json({ message: "Username already exists" });
    }
    
    // Hash the password
    const hashedPassword = await hashPassword(req.body.password);
    
    // Create the admin user
    const [admin] = await db
      .insert(adminUsers)
      .values({
        username: req.body.username,
        email: req.body.email,
        passwordHash: hashedPassword,
        displayName: req.body.displayName,
        role: req.body.role,
      })
      .returning();
    
    // Don't return the password hash
    const { passwordHash, ...adminWithoutPassword } = admin;
    
    res.status(201).json(adminWithoutPassword);
  } catch (error) {
    console.error("Error creating admin:", error);
    res.status(500).json({ message: "Failed to create admin" });
  }
}

/**
 * Admin login handler
 * @param req Express request
 * @param res Express response
 */
export async function adminLogin(req: Request, res: Response) {
  try {
    console.log("Admin login attempt:", req.body.username);
    
    // Find the admin by username
    const admin = await db.query.adminUsers.findFirst({
      where: (admins: any) => {
        return eq(admins.username, req.body.username);
      },
    });
    
    if (!admin) {
      console.log("Admin not found:", req.body.username);
      return res.status(401).json({ message: "Invalid credentials" });
    }
    
    // Verify the password
    const passwordValid = await verifyPassword(req.body.password, admin.passwordHash);
    
    if (!passwordValid) {
      console.log("Invalid password for admin:", req.body.username);
      return res.status(401).json({ message: "Invalid credentials" });
    }
    
    console.log("Admin login successful:", req.body.username);
    
    // Update last login time
    await db
      .update(adminUsers)
      .set({ lastLogin: new Date() })
      .where(eq(adminUsers.id, admin.id));
    
    // Create session data (without password hash)
    const adminSession: AdminSession = {
      id: admin.id,
      username: admin.username,
      email: admin.email,
      displayName: admin.displayName,
      role: admin.role,
    };
    
    // Store in session
    req.session.admin = adminSession;
    
    res.status(200).json(adminSession);
  } catch (error) {
    console.error("Admin login error:", error);
    res.status(500).json({ message: "Login failed" });
  }
}

/**
 * Admin logout handler
 * @param req Express request
 * @param res Express response
 */
export function adminLogout(req: Request, res: Response) {
  // Clear the admin from session
  req.session.admin = undefined;
  res.status(200).json({ message: "Logged out successfully" });
}

/**
 * Middleware to check if a request is from an authenticated admin
 * @param req Express request
 * @param res Express response
 * @param next Next function
 */
export function isAdminAuthenticated(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.session?.admin) {
    next();
  } else {
    res.status(401).json({ message: "Admin authentication required" });
  }
}

// Add missing export that routes.ts needs
export const adminAuth = isAdminAuthenticated;

/**
 * Middleware to check if a request is from an authenticated admin
 * Alias of isAdminAuthenticated for simpler naming
 * @param req Express request
 * @param res Express response
 * @param next Next function
 */
export function isAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!req.session?.admin) {
    return res.status(401).json({ message: "Admin authentication required" });
  }
  
  // Attach admin session to request object
  req.admin = req.session.admin;
  
  // Add adminUser for compatibility with routes expecting this property
  req.adminUser = req.session.admin;
  
  next();
}

/**
 * Middleware to check if a request is from an authenticated admin with a specific role
 * @param roles Array of allowed roles
 * @returns Middleware function
 */
export function hasAdminRole(roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Admin authentication required" });
    }
    
    // Attach admin session to request object if not already done
    if (!req.admin) {
      req.admin = req.session.admin;
    }
    
    if (!roles.includes(req.session.admin.role)) {
      return res.status(403).json({ message: "Insufficient admin privileges" });
    }
    
    next();
  };
}

/**
 * Get current admin user handler
 * @param req Express request
 * @param res Express response
 */
export function getCurrentAdmin(req: Request, res: Response) {
  if (!req.session?.admin) {
    return res.status(401).json({ message: "Not logged in as admin" });
  }
  
  res.json(req.session.admin);
}

// Extend Express Session interface to include admin
declare module "express-session" {
  export interface SessionData {
    admin?: AdminSession;
  }
}

// Type augmentation for Express Request to include admin property
declare global {
  namespace Express {
    interface Request {
      admin?: AdminSession;
      adminUser?: AdminSession; // Added for compatibility
    }
  }
}