import { Express, Request, Response } from 'express';
import dotenv from "dotenv";
import { createServer, Server } from "http";
import { storage } from "./storage.js";
import express from "express";
import { z } from "zod";
import { register, login, logout, isAuthenticated, getCurrentUser, updateUser } from "./auth.js";
import { setupOAuth } from "./oauth.js";
import { db } from "./db.js";
import { eq } from "drizzle-orm";
import { isAdmin } from './admin-auth.js';
import { createCreatorValidationRoutes } from './routes/creator-validation.js';
import { CreatorValidationService } from './creatorValidation/service.js';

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

// Helper function to get the YouTube redirect URI based on environment
export function getYouTubeRedirectUri(): string {
  const { NODE_ENV, YOUTUBE_REDIRECT_URI_DEV, YOUTUBE_REDIRECT_URI_PROD } = process.env;
  
  if (NODE_ENV === 'production') {
    if (!YOUTUBE_REDIRECT_URI_PROD) {
      throw new Error('YOUTUBE_REDIRECT_URI_PROD is not defined in production environment');
    }
    return YOUTUBE_REDIRECT_URI_PROD;
  } else {
    if (!YOUTUBE_REDIRECT_URI_DEV) {
      throw new Error('YOUTUBE_REDIRECT_URI_DEV is not defined in development environment');
    }
    return YOUTUBE_REDIRECT_URI_DEV;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Create HTTP server
  const server = createServer(app);
  
  // Authentication routes
  app.post('/api/auth/register', register);
  app.post('/api/auth/login', login);
  app.post('/api/auth/logout', logout);
  app.get('/api/auth/me', getCurrentUser);
  app.post('/api/auth/update', isAuthenticated, updateUser);
  
  // Creator validation routes
  app.use('/api/creator-validation', createCreatorValidationRoutes(storage));
  
  // Additional creator validation routes for backwards compatibility
  app.get('/api/creators/pending', isAdmin, async (req: Request, res: Response) => {
    try {
      const creatorValidationService = new CreatorValidationService(storage);
      const pendingCreators = await creatorValidationService.getPendingCreators();
      res.json({ success: true, pendingCreators });
    } catch (error) {
      console.error('Error fetching pending creators:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch pending creators' });
    }
  });
  
  app.get('/api/creators/categories', async (req: Request, res: Response) => {
    try {
      const creatorValidationService = new CreatorValidationService(storage);
      const categories = await creatorValidationService.getCreatorCategories();
      res.json({ success: true, categories });
    } catch (error) {
      console.error('Error fetching creator categories:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch creator categories' });
    }
  });

  return server;
}