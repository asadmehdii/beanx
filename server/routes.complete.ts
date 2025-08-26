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

// Fonction pour obtenir l'URI de redirection YouTube
export function getYouTubeRedirectUri(): string {
  const { YOUTUBE_REDIRECT_URI, YOUTUBE_REDIRECT_URI_DEV, NODE_ENV } = process.env;
  
  if (NODE_ENV === 'production') {
    if (!YOUTUBE_REDIRECT_URI) {
      throw new Error('YOUTUBE_REDIRECT_URI is not defined in production environment');
    }
    return YOUTUBE_REDIRECT_URI;
  } else {
    if (!YOUTUBE_REDIRECT_URI_DEV) {
      throw new Error('YOUTUBE_REDIRECT_URI_DEV is not defined in development environment');
    }
    return YOUTUBE_REDIRECT_URI_DEV;
  }
}

// Fonction pour enregistrer les routes
export async function registerRoutes(app: Express): Promise<Server> {
  // Créer le serveur HTTP
  const server = createServer(app);

  // Configuration des dossiers d'upload
  setupUploadDirectory();
  
  // Configuration de multer pour l'upload de fichiers
  const upload = multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        cb(null, './uploads');
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
      },
    }),
  });

  // Routes d'authentification
  app.post('/api/auth/register', register);
  app.post('/api/auth/login', login);
  app.post('/api/auth/logout', logout);
  app.get('/api/auth/me', getCurrentUser);
  app.post('/api/auth/update', isAuthenticated, updateUser);

  // Routes protégées
  app.get('/api/auth/protected', isAuthenticated, (req, res) => {
    res.json({ 
      message: 'This is a protected route', 
      user: req.session?.user || req.user 
    });
  });

  // Routes de validation des créateurs
  app.use('/api/creator-validation', createCreatorValidationRoutes(storage));

  // Routes OAuth
  setupOAuth(app);

  // Routes YouTube
  app.use('/api/youtube', youtubeRoutes);

  // Routes TikTok
  app.use('/api/tiktok', tiktokRoutes);

  // Routes Instagram
  app.use('/api/instagram', instagramRoutes);

  // Routes de paiement
  app.use('/api/payments', paymentRoutes);

  // Routes KYC
  app.use('/api/kyc', kycRoutes);

  // Routes d'affiliation
  app.use('/api/affiliation', affiliationRoutes);

  // Routes d'auto-post
  app.use('/api/autopost', autoPostRoutes);

  // Routes de bot
  app.use('/api/bot', botRoutes);

  // Routes Stripe
  app.use('/api/stripe', stripeRoutes);

  // Routes admin
  setupBrandLogoAdminRoutes(app);
  setupOwnerAdminRoutes(app);

  // Route de téléchargement de vidéo
  app.post('/api/upload', isAuthenticated, upload.single('video'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const file = req.file;
      const userId = req.session.user?.id;

      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }

      // Créer l'entrée de vidéo dans la base de données
      const video = await storage.createVideo({
        userId,
        filename: file.filename,
        url: `/uploads/${file.filename}`,
        thumbnailUrl: null, // Sera généré plus tard
        overlayPosition: 'bottom-right', // Position par défaut
        overlaySize: 20, // Taille par défaut
      });

      res.status(201).json(video);
    } catch (error) {
      console.error('Error uploading video:', error);
      res.status(500).json({ message: 'Failed to upload video' });
    }
  });

  // Route pour récupérer la vidéo actuelle
  app.get('/api/videos/current', isAuthenticated, async (req, res) => {
    try {
      const video = await storage.getCurrentVideo();
      if (!video) {
        return res.status(404).json({ message: 'No current video found' });
      }
      res.json(video);
    } catch (error) {
      console.error('Error getting current video:', error);
      res.status(500).json({ message: 'Failed to get current video' });
    }
  });

  // Route pour récupérer toutes les vidéos de l'utilisateur
  app.get('/api/videos', isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }

      const userVideos = await db
        .select()
        .from(videos)
        .where(eq(videos.userId, userId))
        .orderBy(desc(videos.createdAt));

      res.json(userVideos);
    } catch (error) {
      console.error('Error getting videos:', error);
      res.status(500).json({ message: 'Failed to get videos' });
    }
  });

  // Route pour récupérer les vidéos publiées
  app.get('/api/published-videos', isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }

      const publishedVids = await storage.getPublishedVideos(userId);
      res.json(publishedVids);
    } catch (error) {
      console.error('Error getting published videos:', error);
      res.status(500).json({ message: 'Failed to get published videos' });
    }
  });

  // Route pour récupérer les gains de l'utilisateur
  app.get('/api/user/earnings', isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }

      const earnings = await storage.getEarningsSummary(userId);
      res.json(earnings);
    } catch (error) {
      console.error('Error getting earnings:', error);
      res.status(500).json({ message: 'Failed to get earnings' });
    }
  });

  return server;
} 