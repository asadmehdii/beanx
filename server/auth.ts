import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import { storage } from "./storage.js";
import { z } from "zod";
import { insertUserSchema } from "../shared/schema.js";
import dotenv from "dotenv";
import assert from "assert";
import { inspect } from "util";
dotenv.config();

// User session structure
interface UserSession {
  id: number;
  username: string;
  email: string;
  displayName?: string | null;
  isApproved?: boolean;
  approvalStatus?: string;
  approvedCategory?: string | null;
  rejectionReason?: string | null;
}

// Type pour l'objet utilisateur renvoyé dans la réponse
interface UserResponse {
  id: number;
  username: string;
  email: string;
  displayName?: string | null;
  isApproved?: boolean;
  approvalStatus?: string;
  approvedCategory?: string | null;
  rejectionReason?: string | null;
}

// Password hashing utilities
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Add missing function that routes.ts needs
export function isSessionActive(req: Request): boolean {
  return !!(req.session && req.session.user);
}

// Registration handler
export async function register(req: Request, res: Response) {
  try {
    console.log("Register: body received:", inspect(req.body));
    // Extend user schema to include password validation
    const registerSchema = insertUserSchema.extend({
      password: z.string().min(6, "Password must be at least 6 characters"),
      confirmPassword: z.string().optional(),
    }).refine((data: any) => !data.confirmPassword || data.password === data.confirmPassword, {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    });

    // Validate request body
    const userData = registerSchema.parse(req.body);

    console.log("Registration attempt for:", userData.username);

    // Check if username already exists
    const existingUser = await storage.getUserByUsername(userData.username);
    if (existingUser) {
      console.log("Register: username already exists");
      return res.status(409).json({ message: "Username already taken" });
    }

    // Hash password
    const hashedPassword = await hashPassword(userData.password);
    assert(typeof hashedPassword === "string" && hashedPassword.length > 0, "Hashing failed");

    // Create new user with explicit column name mapping and initialiser les champs d'approbation
    const newUser = await storage.createUser({
      username: userData.username,
      email: userData.email,
      displayName: userData.displayName || userData.username,
      passwordHash: hashedPassword,
      profilePicture: userData.profilePicture,
      isApproved: false, // Explicitement mettre à false pour les nouveaux utilisateurs
      approvalStatus: 'pending', // Toujours mettre à 'pending' pour les nouveaux utilisateurs
      approvedCategory: null, // Pas de catégorie approuvée pour les nouveaux utilisateurs
      rejectionReason: null, // Pas de raison de rejet pour les nouveaux utilisateurs
      socialData: {} // Initialiser un objet vide pour les données sociales
    });
    console.log("Register: user created in DB:", newUser);

    // Create user session
    const userSession: UserSession = {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      displayName: newUser.displayName || null,
      isApproved: false, // Ajouter isApproved à la session
      approvalStatus: 'pending' // Ajouter approvalStatus à la session
    };

    // Store user in session
    req.session.user = userSession;
    req.session.save((err) => {
      if (err) {
        console.error("Register: error saving session:", err);
        return res.status(500).json({ message: "Session save failed" });
      }
      console.log("Register: session saved for user:", newUser.id);
      
      // Créer l'objet utilisateur pour la réponse
      const userResponse: UserResponse = {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        displayName: newUser.displayName,
        isApproved: false,
        approvalStatus: 'pending'
      };
      
      res.status(201).json({
        message: "User registered successfully",
        user: userResponse
      });
    });
    return;
  } catch (error: any) {
    console.error("Registration error:", error);
    
    if (error.name === 'ZodError') {
      return res.status(400).json({ 
        message: "Invalid user data", 
        errors: error.errors 
      });
    }
    
    res.status(500).json({ message: "Registration failed" });
  }
}

// Login handler
export async function login(req: Request, res: Response) {
  try {
    console.log("Login: body received:", inspect(req.body));
    const loginSchema = z.object({
      username: z.string().min(1, "Username is required"),
      password: z.string().min(1, "Password is required"),
    });

    // Validate request body
    const { username, password } = loginSchema.parse(req.body);

    console.log("Login attempt for:", username);

    // Check if user exists
    const user = await storage.getUserByUsername(username);
    if (!user) {
      console.log("Login: user not found");
      return res.status(401).json({ message: "Invalid username or password" });
    }

    // Verify password
    const passwordMatch = await verifyPassword(password, user.passwordHash);
    console.log("Login: password match:", passwordMatch);
    if (!passwordMatch) {
      console.log("Login: invalid password");
      return res.status(401).json({ message: "Invalid username or password" });
    }

    console.log("Password verified for user:", username);

    // Create user session
    const userSession: UserSession = {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName || null,
    };

    // Store user in session
    req.session.user = userSession;
    req.session.save((err) => {
      if (err) {
        console.error("Login: error saving session:", err);
        return res.status(500).json({ message: "Session save failed" });
      }
      console.log("Login: session saved for user:", user.id);
      res.status(200).json({
        message: "Login successful",
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          displayName: user.displayName,
        }
      });
    });
    return;
  } catch (error: any) {
    console.error("Login error:", error);
    
    if (error.name === 'ZodError') {
      return res.status(400).json({ 
        message: "Invalid login data", 
        errors: error.errors 
      });
    }
    
    res.status(500).json({ message: "Login failed" });
  }
}

// Logout handler
export function logout(req: Request, res: Response) {
  // Destroy session
  req.session.destroy((err) => {
    if (err) {
      console.error("Logout error:", err);
      return res.status(500).json({ message: "Logout failed" });
    }
    
    // Clear cookie
    res.clearCookie('connect.sid');
    
    // Send success response
    res.status(200).json({ message: "Logout successful" });
  });
}

// Authentication middleware
export function isAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.session.user) {
    // Attach user to request object
    req.user = req.session.user;
    return next();
  }
  
  res.status(401).json({ message: "Unauthorized" });
}

// Admin authentication middleware
export function isAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  // Check if user has admin role
  // For now, allow all authenticated users to access admin functions
  // In production, you would check for admin role
  if (!req.session.user) {
    return res.status(403).json({ message: "Admin access required" });
  }

  // Attach user to request object
  req.user = req.session.user;
  next();
}

// Get current user handler
export async function getCurrentUser(req: Request, res: Response) {
  if (req.session.user) {
    try {
      // Récupérer les informations complètes de l'utilisateur depuis la base de données
      const userId = req.session.user.id;
      const userFromDb = await storage.getUser(userId);
      
      if (!userFromDb) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Créer un objet utilisateur avec les informations nécessaires, y compris isApproved et approvalStatus
      const user = {
        id: userFromDb.id,
        username: userFromDb.username,
        email: userFromDb.email,
        displayName: userFromDb.displayName,
        role: userFromDb.role,
        isApproved: userFromDb.isApproved === true, // Assurer que c'est un booléen
        approvalStatus: userFromDb.approvalStatus || 'pending', // Valeur par défaut si null
        approvedCategory: userFromDb.approvedCategory,
        rejectionReason: userFromDb.rejectionReason
      };
      
      // Mettre à jour la session avec les données les plus récentes
      req.session.user = {
        ...req.session.user,
        // isApproved: user.isApproved, // Removed for now
        // approvalStatus: user.approvalStatus, // Removed for now
        // approvedCategory: user.approvedCategory, // Removed for now
        // rejectionReason: user.rejectionReason // Removed for now
      };
      
      // Réduire les logs pour éviter de polluer le terminal
      // console.log("Current user data:", user);
      res.status(200).json({ user });
    } catch (error) {
      console.error("Error fetching current user:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  } else {
    res.status(401).json({ message: "Not logged in" });
  }
}

// Update user profile handler
export async function updateUser(req: Request, res: Response) {
  try {
    // Check if user is authenticated
    if (!req.session.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.session.user.id;
    
    // Define update schema
    const updateSchema = z.object({
      displayName: z.string().min(1).optional(),
      email: z.string().email().optional(),
    });

    // Validate request body
    const updateData = updateSchema.parse(req.body);
    
    console.log(`Updating user ${userId} with:`, updateData);

    // Update user in database
    await storage.updateUser(userId, updateData);
    
    // Update session data
    if (updateData.displayName) {
      req.session.user.displayName = updateData.displayName;
    }
    
    if (updateData.email) {
      req.session.user.email = updateData.email;
    }
    
    // Save updated session
    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => {
        if (err) {
          console.error("Error saving session:", err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
    
    // Send success response
    res.status(200).json({
      message: "Profile updated successfully",
      user: req.session.user
    });
  } catch (error: any) {
    console.error("Update user error:", error);
    
    if (error.name === 'ZodError') {
      return res.status(400).json({ 
        message: "Invalid user data", 
        errors: error.errors 
      });
    }
    
    res.status(500).json({ message: "Failed to update profile" });
  }
}

// Type augmentation for Express Request to include user property
declare global {
  namespace Express {
    interface Request {
      user?: UserSession;
    }
  }
}