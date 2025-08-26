import express, { Express, Request, Response, NextFunction } from 'express';
import dotenv from "dotenv";
dotenv.config();
import { validateVideo } from "./videoDetection.js"; // Remplace l'ancien système de détection
import { createServer, Server } from "http";
import { storage } from "./storage.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import { setupUploadDirectory } from "./uploadUtils.js";
import { z } from "zod";
import { videos, videoBrand, paymentRecords, publishedVideos, connectedAccounts, paymentRequests } from "../shared/schema.js";
import { register, login, logout, isAuthenticated, getCurrentUser, updateUser } from "./auth.js";
import { setupOAuth } from "./oauth.js";
import { setupAdminRoutes as setupBrandLogoAdminRoutes } from "./admin.js";
import { setupAdminRoutes as setupOwnerAdminRoutes } from "./admin-routes.js";
import { db } from "./db.js";
import { eq, desc, and, or } from "drizzle-orm";
import { google } from 'googleapis';
import { Session } from "express-session";
import { uploadToYouTube } from "./routes/autopost.js";
import { sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import crypto from 'crypto';
import paymentRoutes from "./routes/payment.js";
import kycRoutes from "./routes/kyc.js";
import autoPostRoutes from "./routes/autopost.js";
import affiliationRoutes from "./routes/affiliation.js";
import botRoutes from "./routes/bot.js";
import youtubeRoutes from "./routes/youtube.js";
import tiktokRoutes from "./routes/tiktok.js";
import stripeRoutes from "./routes/stripe.js";
import stripeRouter from './routes/stripe.js';
import adminUserRoutes from './routes/admin.js';
import { promisify } from 'util';
import cors from 'cors';
import { isAdmin } from './auth.js';
import { users } from '../shared/schema.js';
import { createCreatorValidationRoutes } from './routes/creator-validation.js';
import { slugify, generateStandardLogoFilename } from './lib/utils.js';
import { runCompleteAnalysis } from './aiAnalysisPipeline.js';
import instagramRoutes from "./routes/instagram.js";
import session from 'express-session';
import { pool } from './db.js';

// Import des types depuis le fichier types.ts
import { VideoOverlayData } from './types.js';

// Import des fonctions depuis validateStripeConfig.js
import validateStripeConfig from './validateStripeConfig.js';
import { createCheckoutSession, handleStripeWebhook } from './validateStripeConfig.js';

// Extend the express-session Session type to include our custom properties
declare module 'express-session' {
  interface SessionData {
    user?: {
      id: number;
      username: string;
      email: string;
      displayName?: string | null;
    };
    oauthPlatform?: string;
    codeVerifier?: string;
    oauthState?: string;
  }
}

// Fonction pour planifier le nettoyage des fichiers temporaires
function scheduleCleanup(files: string[], delay: number): void {
  setTimeout(() => {
    files.forEach(file => {
      try {
        if (fs.existsSync(file)) {
          fs.unlinkSync(file);
          console.log(`Cleaned up temporary file: ${file}`);
        }
      } catch (err) {
        console.error(`Error cleaning up file ${file}:`, err);
      }
    });
  }, delay);
}

// Fonction pour enregistrer les routes
export async function registerRoutes(app: Express): Promise<Server> {
  // Créer le serveur HTTP
  const server = createServer(app);

  // ... le reste du code de la fonction registerRoutes
  
  return server;
} 