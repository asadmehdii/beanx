import express, { Express, Request, Response, NextFunction } from 'express';
import dotenv from "dotenv";
dotenv.config();
// import { runAIContentCheck } from "./aiReview.js";
import { validateVideo } from "./videoDetection.js"; // Remplace l'ancien système de détection
import { createServer, Server } from "http";
import { storage } from "./storage.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import { setupUploadDirectory } from "./uploadUtils.js";
import { z } from "zod";
import { videos, videoBrand, paymentRecords, publishedVideos, connectedAccounts, users } from "../shared/schema.js";
import { register, login, logout, isAuthenticated, getCurrentUser, updateUser } from "./auth.js";
import { setupOAuth } from "./oauth.js";
import { setupAdminRoutes as setupBrandLogoAdminRoutes } from "./admin.js";
import { setupAdminRoutes as setupOwnerAdminRoutes } from "./admin-routes.js";
import { db } from "./db.js";
import { eq, desc, and, or, ne, asc, like, isNull } from "drizzle-orm";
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
import { OAuth } from './oauth.js';
import { createCreatorValidationRoutes } from './routes/creator-validation.js';
import { slugify, generateStandardLogoFilename } from './lib/utils.js';
import { runCompleteAnalysis } from './aiAnalysisPipeline.js';
import instagramRoutes from "./routes/instagram.js";
import session from 'express-session';
import { pool } from './db.js';
import { 
  type OverlayPosition,
  type VideoOverlayData
} from './storage.js';
import { processVideoWithOverlay, scheduleCleanup } from './videoProcessor.js';
import validateStripeConfig, { 
  createCheckoutSession, 
  handleStripeWebhook 
} from './validateStripeConfig.js';
import earningsRouter from './routes/earnings.js';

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

// Validate YouTube OAuth environment variables at startup
// IMPORTANT: Restart the server after changing .env variables
function validateYouTubeOAuthConfig() {
  const { 
    NODE_ENV, 
    YOUTUBE_CLIENT_ID, 
    YOUTUBE_CLIENT_SECRET, 
    YOUTUBE_REDIRECT_URI_DEV, 
    YOUTUBE_REDIRECT_URI_PROD 
  } = process.env;

  // Check if NODE_ENV is valid
  if (NODE_ENV !== 'development' && NODE_ENV !== 'production') {
    console.error('ERROR: NODE_ENV must be either "development" or "production"');
    console.error('Current NODE_ENV:', NODE_ENV);
    process.exit(1);
  }

  // Check if required YouTube OAuth variables are set
  const missingVars = [];
  if (!YOUTUBE_CLIENT_ID) missingVars.push('YOUTUBE_CLIENT_ID');
  if (!YOUTUBE_CLIENT_SECRET) missingVars.push('YOUTUBE_CLIENT_SECRET');
  if (!YOUTUBE_REDIRECT_URI_DEV) missingVars.push('YOUTUBE_REDIRECT_URI_DEV');
  if (!YOUTUBE_REDIRECT_URI_PROD) missingVars.push('YOUTUBE_REDIRECT_URI_PROD');

  if (missingVars.length > 0) {
    console.error('ERROR: Missing required YouTube OAuth environment variables:');
    missingVars.forEach(v => console.error(`- ${v}`));
    process.exit(1);
  }

  // Log the current configuration
  console.log('YouTube OAuth configuration:');
  console.log('- Environment:', NODE_ENV);
  console.log('- Client ID:', YOUTUBE_CLIENT_ID ? '✓ Set' : '✗ Missing');
  console.log('- Client Secret:', YOUTUBE_CLIENT_SECRET ? '✓ Set' : '✗ Missing');
  console.log('- Redirect URI (DEV):', YOUTUBE_REDIRECT_URI_DEV);
  console.log('- Redirect URI (PROD):', YOUTUBE_REDIRECT_URI_PROD);
  console.log('- Active Redirect URI:', getYouTubeRedirectUri());
}

// Validate TikTok OAuth environment variables at startup
// IMPORTANT: Restart the server after changing .env variables
function validateTikTokOAuthConfig() {
  const { 
    NODE_ENV, 
    TIKTOK_CLIENT_KEY, 
    TIKTOK_CLIENT_SECRET, 
    TIKTOK_REDIRECT_URI_DEV, 
    TIKTOK_REDIRECT_URI_PROD,
    SESSION_SECRET
  } = process.env;

  // Check if NODE_ENV is valid
  if (NODE_ENV !== 'development' && NODE_ENV !== 'production') {
    console.error('ERROR: NODE_ENV must be either "development" or "production"');
    console.error('Current NODE_ENV:', NODE_ENV);
    process.exit(1);
  }

  // Check if required TikTok OAuth variables are set
  const missingVars = [];
  if (!TIKTOK_CLIENT_KEY) missingVars.push('TIKTOK_CLIENT_KEY');
  if (!TIKTOK_CLIENT_SECRET) missingVars.push('TIKTOK_CLIENT_SECRET');
  if (NODE_ENV === 'development' && !TIKTOK_REDIRECT_URI_DEV) missingVars.push('TIKTOK_REDIRECT_URI_DEV');
  if (NODE_ENV === 'production' && !TIKTOK_REDIRECT_URI_PROD) missingVars.push('TIKTOK_REDIRECT_URI_PROD');
  if (!SESSION_SECRET) missingVars.push('SESSION_SECRET');

  if (missingVars.length > 0) {
    console.error(`ERROR: Missing required TikTok OAuth environment variables: ${missingVars.join(', ')}`);
    process.exit(1);
  }

  // Log the current configuration
  console.log('TikTok OAuth Configuration:');
  console.log('- Client Key:', process.env.TIKTOK_CLIENT_KEY ? '✓ Set' : '✗ Missing');
  console.log('- Client Secret:', process.env.TIKTOK_CLIENT_SECRET ? '✓ Set' : '✗ Missing');
  console.log('- Dev Redirect URI:', process.env.TIKTOK_REDIRECT_URI_DEV || '✗ Missing');
  console.log('- Prod Redirect URI:', process.env.TIKTOK_REDIRECT_URI_PROD || '✗ Missing');
  console.log('- Active Redirect URI:', process.env.NODE_ENV === 'production' ? process.env.TIKTOK_REDIRECT_URI_PROD : process.env.TIKTOK_REDIRECT_URI_DEV);
}

// Validate Facebook OAuth environment variables at startup
// IMPORTANT: Restart the server after changing .env variables
function validateFacebookOAuthConfig() {
  const { 
    NODE_ENV, 
    FACEBOOK_CLIENT_ID, 
    FACEBOOK_CLIENT_SECRET, 
    FACEBOOK_REDIRECT_URI,
    FACEBOOK_SCOPES
  } = process.env;

  // Check if NODE_ENV is valid
  if (NODE_ENV !== 'development' && NODE_ENV !== 'production') {
    console.error('ERROR: NODE_ENV must be either "development" or "production"');
    console.error('Current NODE_ENV:', NODE_ENV);
    process.exit(1);
  }

  // Check if required Facebook OAuth variables are set
  const missingVars = [];
  if (!FACEBOOK_CLIENT_ID) missingVars.push('FACEBOOK_CLIENT_ID');
  if (!FACEBOOK_CLIENT_SECRET) missingVars.push('FACEBOOK_CLIENT_SECRET');
  if (!FACEBOOK_REDIRECT_URI) missingVars.push('FACEBOOK_REDIRECT_URI');
  if (!FACEBOOK_SCOPES) missingVars.push('FACEBOOK_SCOPES');

  if (missingVars.length > 0) {
    console.error(`ERROR: Missing required Facebook OAuth environment variables: ${missingVars.join(', ')}`);
    process.exit(1);
  }

  // Vérifier que tous les scopes nécessaires sont présents
  const requiredScopes = [
    'public_profile',
    'email',
    'instagram_basic',
    'instagram_content_publish',
    'pages_read_engagement',
    'pages_show_list',
    'instagram_manage_comments'
  ];
  
  const configuredScopes = FACEBOOK_SCOPES?.split(',') || [];
  const missingScopes = requiredScopes.filter(scope => !configuredScopes.includes(scope));
  
  if (missingScopes.length > 0) {
    console.warn(`⚠️ WARNING: Missing recommended Facebook OAuth scopes for Instagram Reels: ${missingScopes.join(', ')}`);
    console.warn('⚠️ Instagram Reels publishing may not work correctly without these scopes.');
  }

  // Log the current configuration
  console.log('Facebook OAuth Configuration:');
  console.log('- Client ID:', FACEBOOK_CLIENT_ID ? '✓ Set' : '✗ Missing');
  console.log('- Client Secret:', FACEBOOK_CLIENT_SECRET ? '✓ Set' : '✗ Missing');
  console.log('- Redirect URI:', FACEBOOK_REDIRECT_URI);
  console.log('- Scopes:', FACEBOOK_SCOPES);
}

// Helper function to generate a random string for PKCE
function generateRandomString(length: number): string {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  let text = '';
  for (let i = 0; i < length; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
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

/**
 * Ensures all API errors return a consistent JSON response format
 * This prevents any HTML error pages from being returned by Express
 */
function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  // Skip if headers already sent or response already handled
  if (res.headersSent) {
    return next(err);
  }

  // Log the error for debugging
  console.error(`API Error [${req.method} ${req.path}]:`, err);
  
  // Determine status code
  const status = err.status || err.statusCode || 500;
  
  // Ensure we always return JSON
  res.status(status).json({
    error: status >= 500 ? 'Internal Server Error' : 'Request Error',
    message: err.message || 'An unexpected error occurred',
    path: req.path
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup upload directory
  await setupUploadDirectory(path.join(process.cwd(), 'uploads'));

  // Add global error handler to ensure all API errors return JSON
  app.use(errorHandler);

  // Root route handler
  app.get('/', (req, res) => {
    res.json({
      message: 'Beanx API Server',
      status: 'running',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      endpoints: {
        health: '/api/health',
        auth: '/api/auth',
        videos: '/api/videos',
        brands: '/api/brands',
        earnings: '/api/earnings',
        admin: '/api/admin'
      }
    });
  });

  // Health check endpoint for Railway
  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  });

  // Create HTTP server
  const server = createServer(app);

  // Register auth routes
  app.post('/api/auth/register', register);
  app.post('/api/auth/login', login);
  app.post('/api/auth/logout', logout);
  app.get('/api/auth/me', getCurrentUser);

  // Validate YouTube OAuth configuration at startup
  validateYouTubeOAuthConfig();
  
  // Validate TikTok OAuth configuration at startup
  validateTikTokOAuthConfig();
  
  // Validate Facebook OAuth configuration at startup
  validateFacebookOAuthConfig();
  
  // Update the L'Oréal logo
  try {
    await storage.updateLorealLogo();
  } catch (error) {
    console.error("Error updating L'Oréal logo:", error);
  }
  
  // Authentication routes
  app.post('/api/auth/register', register);
  app.post('/api/auth/login', login);
  app.post('/api/auth/logout', logout);
  app.get('/api/auth/me', getCurrentUser);
  app.post('/api/auth/update', isAuthenticated, updateUser);
  
  // Creator validation routes
  app.use('/api/creator-validation', createCreatorValidationRoutes(storage));
  
  // Protected route example
  app.get('/api/auth/protected', isAuthenticated, (req, res) => {
    res.json({ 
      message: 'This is a protected route', 
      user: req.session?.user || req.user 
    });
  });

  // Set up OAuth routes and strategies
  setupOAuth(app);
  
  // YouTube OAuth specific routes
  app.get('/connect/youtube', isAuthenticated, (req, res) => {
    // Rediriger vers la route /api/auth/google avec les paramètres appropriés
    // Cette approche assure que nous utilisons le même chemin de callback que celui configuré dans Google Console
    res.redirect('/api/auth/google?flowName=YouTubeUpload&platform=youtube');
  });
  
  // Instagram routes
  app.use('/api/instagram', instagramRoutes);
  
  // Google OAuth routes
  app.get('/api/auth/google', isAuthenticated, (req, res) => {
    try {
      const { flowName, platform } = req.query;
      
      // Store OAuth flow information in session
      req.session.oauthPlatform = platform as string || 'google';
      
      // Get Google OAuth credentials
      const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
      const redirectUri = getYouTubeRedirectUri();
      
      if (!clientId) {
        throw new Error('Google OAuth client ID not configured');
      }
      
      // Generate state parameter to prevent CSRF
      const state = `beanx_google_${req.session.user?.id}_${Date.now()}`;
      req.session.oauthState = state;
      
      // Build Google authorization URL
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
        state: state,
        access_type: 'offline',
        prompt: 'consent'
      });
      
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
      console.log(`Redirecting to Google OAuth: ${authUrl}`);
      
      res.redirect(authUrl);
    } catch (error) {
      console.error('Error starting Google OAuth flow:', error);
      res.redirect('/connect-accounts?error=google_auth_failed');
    }
  });
  
  app.get('/api/auth/google/callback', isAuthenticated, async (req, res) => {
    try {
      const { code, state } = req.query;
      
      // Verify state parameter to prevent CSRF
      if (!state || state !== req.session.oauthState) {
        throw new Error('Invalid state parameter');
      }
      
      // Clear the state from session
      delete req.session.oauthState;
      
      if (!code) {
        throw new Error('No authorization code received from Google');
      }
      
      const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
      const redirectUri = getYouTubeRedirectUri();
      
      if (!clientId || !clientSecret) {
        throw new Error('Google OAuth credentials not configured');
      }
      
      // Exchange code for access token
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code: String(code),
          grant_type: 'authorization_code',
          redirect_uri: redirectUri
        }).toString()
      });
      
      const tokenData = await tokenResponse.json();
      console.log('Google token response:', JSON.stringify(tokenData, null, 2));
      
      if (tokenData.error) {
        throw new Error(`Google OAuth error: ${tokenData.error_description || tokenData.error}`);
      }
      
      const { access_token, refresh_token, expires_in } = tokenData;
      
      // Get user profile data
      const profileResponse = await fetch(`https://www.googleapis.com/oauth2/v2/userinfo?access_token=${access_token}`);
      const profileData = await profileResponse.json();
      console.log('Google profile response:', JSON.stringify(profileData, null, 2));
      
      if (profileData.error) {
        throw new Error(`Google profile error: ${profileData.error.message || JSON.stringify(profileData.error)}`);
      }
      
      const { id: googleId, name, email, picture } = profileData;
      
      // Get YouTube channel information
      const youtubeResponse = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true&access_token=${access_token}`);
      const youtubeData = await youtubeResponse.json();
      console.log('YouTube channel response:', JSON.stringify(youtubeData, null, 2));
      
      let channelTitle = 'YouTube Channel';
      let channelId = googleId;
      
      if (youtubeData.items && youtubeData.items.length > 0) {
        channelTitle = youtubeData.items[0].snippet.title;
        channelId = youtubeData.items[0].id;
      }
      
      // Calculate token expiration
      const tokenExpiresAt = expires_in 
        ? new Date(Date.now() + expires_in * 1000) 
        : undefined;
      
      // Store the connected account in the database
      const userId = req.session.user?.id;
      if (!userId) {
        throw new Error('User not authenticated');
      }
      
      // Check if Google/YouTube account is already connected
      const [existingAccount] = await db
        .select()
        .from(connectedAccounts)
        .where(
          and(
            eq(connectedAccounts.userId, userId),
            or(
              eq(connectedAccounts.platform, 'google'),
              eq(connectedAccounts.platform, 'youtube')
            )
          )
        );
        
      const userProfile = {
        displayName: name,
        email: email,
        id: googleId,
        picture: picture,
        channelTitle: channelTitle,
        channelId: channelId
      };
      
      if (existingAccount) {
        // Update existing account
        await db
          .update(connectedAccounts)
          .set({
            accessToken: access_token,
            refreshToken: refresh_token || existingAccount.refreshToken,
            expiresAt: tokenExpiresAt,
            platformUserId: googleId,
            profileData: userProfile
          })
          .where(eq(connectedAccounts.id, existingAccount.id));
      } else {
        // Create new connection
        await db
          .insert(connectedAccounts)
          .values({
            userId,
            platform: 'youtube',
            accessToken: access_token,
            refreshToken: refresh_token || null,
            expiresAt: tokenExpiresAt,
            platformUserId: googleId,
            profileData: userProfile
          });
      }
      
      console.log(`Google/YouTube account successfully connected for user ${userId}!`);
      
      // Redirect back to the connect accounts page with success status
      res.redirect('/connect-accounts?status=youtube_connected');
    } catch (error) {
      console.error('Error in Google OAuth callback:', error);
      res.redirect('/connect-accounts?error=google_auth_failed');
    }
  });
  
  // Facebook OAuth specific routes
  app.get('/connect/facebook', isAuthenticated, (req, res) => {
    try {
      const { FACEBOOK_CLIENT_ID, FACEBOOK_REDIRECT_URI, FACEBOOK_SCOPES } = process.env;
      
      if (!FACEBOOK_CLIENT_ID || !FACEBOOK_REDIRECT_URI || !FACEBOOK_SCOPES) {
        throw new Error('Facebook OAuth configuration is incomplete');
      }
      
      // Generate state parameter to prevent CSRF
      const state = `beanx_fb_${req.session.user?.id}_${Date.now()}`;
      req.session.oauthState = state;
      
      // Build Facebook authorization URL
      const params = new URLSearchParams({
        client_id: FACEBOOK_CLIENT_ID,
        redirect_uri: FACEBOOK_REDIRECT_URI,
        state: state,
        scope: FACEBOOK_SCOPES,
        response_type: 'code'
      });
      
      const authUrl = `https://www.facebook.com/v18.0/dialog/oauth?${params.toString()}`;
      console.log(`Redirecting to Facebook OAuth: ${authUrl}`);
      
      res.redirect(authUrl);
    } catch (error) {
      console.error('Error starting Facebook OAuth flow:', error);
      res.redirect('/connect-accounts?error=facebook_auth_failed');
    }
  });
  
  app.get('/connect/facebook/callback', isAuthenticated, async (req, res) => {
    try {
      const { code, state } = req.query;
      
      // Verify state parameter to prevent CSRF
      if (!state || state !== req.session.oauthState) {
        throw new Error('Invalid state parameter');
      }
      
      // Clear the state from session
      delete req.session.oauthState;
      
      if (!code) {
        throw new Error('No authorization code received from Facebook');
      }
      
      const { FACEBOOK_CLIENT_ID, FACEBOOK_CLIENT_SECRET, FACEBOOK_REDIRECT_URI } = process.env;
      
      // Exchange code for access token
      const tokenResponse = await fetch('https://graph.facebook.com/v18.0/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: FACEBOOK_CLIENT_ID,
          client_secret: FACEBOOK_CLIENT_SECRET,
          redirect_uri: FACEBOOK_REDIRECT_URI,
          code: code
        })
      });
      
      const tokenData = await tokenResponse.json();
      console.log('Facebook token response:', JSON.stringify(tokenData, null, 2));
      
      if (tokenData.error) {
        throw new Error(`Facebook OAuth error: ${tokenData.error.message || JSON.stringify(tokenData.error)}`);
      }
      
      const { access_token, expires_in } = tokenData;
      
      // Get user profile data
      const profileResponse = await fetch(`https://graph.facebook.com/v18.0/me?fields=id,name,email&access_token=${access_token}`);
      const profileData = await profileResponse.json();
      console.log('Facebook profile response:', JSON.stringify(profileData, null, 2));
      
      if (profileData.error) {
        throw new Error(`Facebook profile error: ${profileData.error.message || JSON.stringify(profileData.error)}`);
      }
      
      const { id: facebookId, name, email } = profileData;
      
      // Calculate token expiration
      const tokenExpiresAt = expires_in 
        ? new Date(Date.now() + expires_in * 1000) 
        : undefined;
      
      // Store the connected account in the database
      const userId = req.session.user?.id;
      if (!userId) {
        throw new Error('User not authenticated');
      }
      
      // Check if Facebook account is already connected
      const [existingAccount] = await db
        .select()
        .from(connectedAccounts)
        .where(
          and(
            eq(connectedAccounts.userId, userId),
            eq(connectedAccounts.platform, 'facebook')
          )
        );
        
      const userProfile = {
        displayName: name,
        email: email,
        id: facebookId
      };
      
      if (existingAccount) {
        // Update existing account
        await db
          .update(connectedAccounts)
          .set({
            accessToken: access_token,
            expiresAt: tokenExpiresAt,
            platformUserId: facebookId,
            profileData: userProfile
          })
          .where(eq(connectedAccounts.id, existingAccount.id));
      } else {
        // Create new connection
        await db
          .insert(connectedAccounts)
          .values({
            userId,
            platform: 'facebook',
            accessToken: access_token,
            expiresAt: tokenExpiresAt,
            platformUserId: facebookId,
            profileData: userProfile
          });
      }
      
      console.log(`Facebook account successfully connected for user ${userId}!`);
      
      // Redirect back to the connect accounts page with success status
      res.redirect('/connect-accounts?status=facebook_connected');
    } catch (error) {
      console.error('Error in Facebook OAuth callback:', error);
      res.redirect('/connect-accounts?error=facebook_auth_failed');
    }
  });
  
  // TikTok OAuth specific routes
  app.get('/connect/tiktok', isAuthenticated, (req, res) => {
    try {
      // A. Generate a random code_verifier (43-128 chars)
      const codeVerifier = generateRandomString(60);
      req.session.codeVerifier = codeVerifier;
      
      console.log('Generated code_verifier:', codeVerifier);

      // B. Compute the code_challenge: SHA256 → hex string
      const sha256Hash = crypto.createHash('sha256').update(codeVerifier).digest();
      const codeChallenge = sha256Hash.toString('hex');
      
      console.log('Generated code_challenge:', codeChallenge);

      // C. Select redirect URI from env
      const redirectUri = process.env.NODE_ENV === 'production'
        ? process.env.TIKTOK_REDIRECT_URI_PROD
        : process.env.TIKTOK_REDIRECT_URI_DEV;
      
      if (!redirectUri) {
        throw new Error('TikTok redirect URI is not configured');
      }

      // D. Build TikTok authorization URL with PKCE params
      const params = new URLSearchParams({
        client_key: process.env.TIKTOK_CLIENT_KEY || '',
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'user.info.basic,video.upload',
        state: `beanx_${req.session.user?.id}`,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
      });
      
      const authUrl = `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;
      console.log(`Redirecting to TikTok OAuth: ${authUrl}`);
      
      res.redirect(authUrl);
    } catch (error) {
      console.error('Error starting TikTok OAuth flow:', error);
      res.redirect('/connect-accounts?error=tiktok_auth_failed');
    }
  });
  
  app.get('/connect/tiktok/callback', isAuthenticated, async (req, res) => {
    try {
      const { code } = req.query;
      const codeVerifier = req.session.codeVerifier;
      
      console.log('TikTok callback received:', { 
        code: code ? `${String(code).substring(0, 5)}...` : 'missing',
        hasCodeVerifier: !!codeVerifier
      });
      
      if (!code || !codeVerifier) {
        return res.redirect('/connect-accounts?error=invalid_oauth');
      }
      
      const redirectUri = process.env.NODE_ENV === 'production'
        ? process.env.TIKTOK_REDIRECT_URI_PROD
        : process.env.TIKTOK_REDIRECT_URI_DEV;
        
      if (!redirectUri) {
        throw new Error('TikTok redirect URI is not configured');
      }

      // Form-encode parameters for token exchange
      const params = new URLSearchParams({
        client_key: process.env.TIKTOK_CLIENT_KEY || '',
        client_secret: process.env.TIKTOK_CLIENT_SECRET || '',
        code: String(code),
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code_verifier: codeVerifier
      });
      
      console.log('Token exchange request:', {
        url: 'https://open.tiktokapis.com/v2/oauth/token/',
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        redirect_uri: redirectUri,
        code_verifier_length: codeVerifier.length
      });

      const tokenResponse = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString()
      });
      
      const data = await tokenResponse.json();
      console.log('TikTok token response:', JSON.stringify(data, null, 2));
      
      if (data.error) {
        throw new Error(`TikTok OAuth error: ${data.error_description || data.error}`);
      }
      
      // Extract token data directly from the top-level response (not nested under data.data)
      console.log('TikTok token payload:', data);
      const { access_token, refresh_token, open_id, expires_in } = data;
      
      // Store the connected account in the database
      const userId = req.session.user?.id;
      if (!userId) {
        throw new Error('User not authenticated');
      }
      
      // Calculate token expiration
      const tokenExpiresAt = expires_in 
        ? new Date(Date.now() + expires_in * 1000) 
        : undefined;
      
      // Get user profile data
      const profileResponse = await fetch('https://open.tiktokapis.com/v2/user/info/', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${access_token}`,
          'Content-Type': 'application/json'
        }
      });
      
      const profileData = await profileResponse.json();
      console.log('TikTok profile response:', JSON.stringify(profileData, null, 2));
      
      // Extract profile information - handle both nested and non-nested responses
      let userData;
      if (profileData.data && profileData.data.user) {
        userData = profileData.data.user;
      } else {
        userData = profileData.user || profileData || {};
      }
      
      const userProfile = {
        displayName: userData.display_name || userData.nickname || '',
        avatar: userData.avatar_url || userData.avatar_large_url || '',
        username: userData.username || ''
      };
      
      // Check if TikTok account is already connected
      const [existingAccount] = await db
        .select()
        .from(connectedAccounts)
        .where(
          and(
            eq(connectedAccounts.userId, userId),
            eq(connectedAccounts.platform, 'tiktok')
          )
        );
        
      if (existingAccount) {
        // Update existing account
        await db
          .update(connectedAccounts)
          .set({
            accessToken: access_token,
            refreshToken: refresh_token || existingAccount.refreshToken,
            expiresAt: tokenExpiresAt,
            platformUserId: open_id,
            profileData: userProfile
          })
          .where(eq(connectedAccounts.id, existingAccount.id));
      } else {
        // Create new connection
        await db
          .insert(connectedAccounts)
          .values({
            userId,
            platform: 'tiktok',
            accessToken: access_token,
            refreshToken: refresh_token || null,
            expiresAt: tokenExpiresAt,
            platformUserId: open_id,
            profileData: userProfile
          });
      }
      
      // Clear up the session
      delete req.session.codeVerifier;
      
      console.log(`TikTok account successfully connected for user ${userId}!`);
      
      // Redirect back to the connect accounts page with success status
      res.redirect('/connect-accounts?status=tiktok_connected');
    } catch (error) {
      console.error('Error in TikTok OAuth callback:', error);
      res.redirect('/connect-accounts?error=tiktok_auth_failed');
    }
  });
  
  // Set up admin routes for brand logos and owner dashboard
  setupBrandLogoAdminRoutes(app); // For brand logo management
  setupOwnerAdminRoutes(app); // For payments and user management
  
  // Ensure uploads/logos directory exists
  const logosDir = path.join(process.cwd(), 'uploads', 'logos');
  if (!fs.existsSync(logosDir)) {
    fs.mkdirSync(logosDir, { recursive: true });
    console.log('Created directory for logo uploads:', logosDir);
  }
  
  // Register new route modules
  app.use('/api/payment', paymentRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/kyc', kycRoutes);
  app.use('/api/affiliation', affiliationRoutes);
  app.use('/api/bot', botRoutes);
  app.use('/api/autopost', autoPostRoutes);
  app.use('/api/youtube', youtubeRoutes);
  app.use('/api/tiktok', tiktokRoutes);
  app.use('/api/stripe', stripeRouter);
  app.use('/api/earnings', earningsRouter);
  app.use('/api/admin', adminUserRoutes);
  
  // Set up uploads directory
  const uploadsDir = path.join(process.cwd(), "uploads");
  setupUploadDirectory(uploadsDir);

  // Configure multer for video upload
  const videoStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = path.extname(file.originalname);
      cb(null, `video-${uniqueSuffix}${ext}`);
    }
  });

  const videoUpload = multer({
    storage: videoStorage,
    limits: {
      fileSize: 50 * 1024 * 1024 // 50 MB
    },
    fileFilter: (_req, file, cb) => {
      // Extended regex to support all major video formats including iPhone formats
      // This supports TikTok, Instagram, Twitter, and YouTube Shorts format requirements
      const filetypes = /mp4|mov|m4v|mpeg|mpg|avi|wmv|flv|webm|3gp|3g2|mkv|ts|mts|hevc|qt/;
      
      // List of valid video MIME types (extended for mobile)
      const validMimeTypes = [
        'video/mp4',
        'video/quicktime',      // .mov (common iPhone format)
        'video/x-m4v',          // .m4v (common iPhone format)
        'video/webm',           // WebM
        'video/3gpp',           // .3gp
        'video/3gpp2',          // .3g2
        'video/x-msvideo',      // .avi
        'video/x-ms-wmv',       // .wmv
        'video/x-flv',          // .flv
        'video/mpeg',           // .mpeg, .mpg
        'video/mp2t',           // .ts
        'video/x-matroska',     // .mkv
        'video/hevc',           // HEVC
        
        // Additional mobile-specific formats
        'application/octet-stream', // Some phones use this generic type
        'audio/mp4',            // Some iOS devices use this for videos
        'application/mp4',      // Some Android devices
      ];
      
      // For empty or undefined MIME types, check extension only
      if (!file.mimetype || file.mimetype === '') {
        console.log(`Warning: Empty MIME type for file: ${file.originalname}`);
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        
        if (extname) {
          console.log(`Accepting ${file.originalname} based on extension alone`);
          return cb(null, true);
        }
      }
      
      // Check if MIME type is in our valid list or matches video/* pattern
      const hasMimeMatch = file.mimetype && (
        validMimeTypes.includes(file.mimetype) || 
        file.mimetype.startsWith('video/')
      );
      
      // Check extension separately
      const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
      
      // Log detailed information for debugging upload issues
      console.log(`Upload file validation:
        - File name: ${file.originalname}
        - MIME type: ${file.mimetype || 'empty/undefined'}
        - MIME type valid: ${hasMimeMatch}
        - Extension: ${path.extname(file.originalname).toLowerCase()}
        - Extension valid: ${extname}
      `);
      
      // Accept if either MIME type or extension indicates video
      if (hasMimeMatch || extname) {
        return cb(null, true);
      }
      
      // Enhanced error message with more helpful information
      cb(new Error("Unsupported video format. Please upload a video in one of these formats: MP4, MOV, M4V, WEBM, 3GP, AVI, WMV, FLV, MPEG, or MKV. If you're uploading from an iPhone, please ensure your video is in MOV or MP4 format."));
    }
  });

  // Serve upload files
  app.use('/uploads', express.static(uploadsDir));

  // Connected accounts API routes
  app.get('/api/connected-accounts', isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }
      
      // Get all connected accounts for the user
      const accounts = await db
        .select()
        .from(connectedAccounts)
        .where(eq(connectedAccounts.userId, userId));
      
      // Transform the data to match the front-end expected format
      const transformedAccounts: any = {
        tiktok: undefined,
        google: undefined,
        youtube: undefined,
        facebook: undefined
      };
      
      accounts.forEach((account: any) => {
        const platform = account.platform;
        const profileData = account.profileData || {};
        
        const transformedAccount = {
          connected: true,
          username: profileData.displayName || profileData.username || 'Connected Account',
          connectedAt: account.createdAt,
          metadata: {
            platformUserId: account.platformUserId,
            accessToken: account.accessToken ? '***' : null,
            refreshToken: account.refreshToken ? '***' : null,
            expiresAt: account.expiresAt,
            profileData: profileData
          }
        };
        
        // Map platform names to front-end expected keys
        if (platform === 'youtube' || platform === 'google') {
          transformedAccounts.youtube = transformedAccount;
          transformedAccounts.google = transformedAccount; // Also set for google key
        } else if (platform === 'tiktok') {
          transformedAccounts.tiktok = transformedAccount;
        } else if (platform === 'facebook') {
          transformedAccounts.facebook = transformedAccount;
        }
      });
      
      res.json({ connectedAccounts: transformedAccounts });
    } catch (error) {
      console.error('Error fetching connected accounts:', error);
      res.status(500).json({ message: 'Failed to fetch connected accounts' });
    }
  });
  
  app.post('/api/disconnect-account/:platform', isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.user?.id;
      const { platform } = req.params;
      
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }
      
      // Delete the connected account
      await db
        .delete(connectedAccounts)
        .where(
          and(
            eq(connectedAccounts.userId, userId),
            eq(connectedAccounts.platform, platform)
          )
        );
      
      res.json({ message: `${platform} account disconnected successfully` });
    } catch (error) {
      console.error('Error disconnecting account:', error);
      res.status(500).json({ message: 'Failed to disconnect account' });
    }
  });

  // The OAuth-based social media authentication routes are now set up by setupOAuth(app)
  // These include:
  // - GET /api/auth/google - Authenticate with Google (YouTube)
  // - GET /api/auth/twitter - Authenticate with Twitter
  // - GET /api/auth/facebook - Authenticate with Facebook (Instagram)
  // - GET /api/auth/tiktok - Authenticate with TikTok
  // - GET /api/connected-accounts - Get all connected accounts
  // - POST /api/disconnect-account/:platform - Disconnect a specific account

  // API Keys endpoint
  app.post('/api/settings/api-keys', async (req, res) => {
    try {
      const schema = z.object({
        tiktokApiKey: z.string().optional(),
        youtubeApiKey: z.string().optional(),
        twitterApiKey: z.string().optional(),
        instagramApiKey: z.string().optional(),
      });

      const apiKeys = schema.parse(req.body);
      
      // In a real implementation, you would securely store these API keys
      // For the demonstration, we'll just return success
      console.log('API keys saved:', Object.keys(apiKeys));
      
      res.status(200).json({ success: true, message: 'API keys saved successfully' });
    } catch (error) {
      console.error('Error saving API keys:', error);
      res.status(500).json({ success: false, message: 'Error saving API keys' });
    }
  });
  
  // Payment Methods Connection API Routes
  
  // MetaMask connection simulation
  app.post('/api/connect/metamask', async (req, res) => {
    try {
      const schema = z.object({
        connection: z.boolean()
      });
      
      schema.parse(req.body);
      
      // In a real implementation, we would verify the MetaMask connection
      // For now, we'll simulate a successful connection
      console.log('MetaMask wallet connected');
      
      // Add a small delay to simulate network latency
      setTimeout(() => {
        res.status(200).json({ 
          success: true, 
          message: 'MetaMask wallet connected successfully',
          connected: true
        });
      }, 300);
    } catch (error) {
      console.error('Error connecting MetaMask wallet:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to connect MetaMask wallet'
      });
    }
  });
  
  // PayPal connection simulation
  app.post('/api/connect/paypal', async (req, res) => {
    try {
      const schema = z.object({
        connection: z.boolean()
      });
      
      schema.parse(req.body);
      
      // In a real implementation, we would initiate OAuth with PayPal
      // For now, we'll simulate a successful connection
      console.log('PayPal account connected');
      
      // Add a small delay to simulate network latency
      setTimeout(() => {
        res.status(200).json({ 
          success: true, 
          message: 'PayPal account connected successfully',
          connected: true
        });
      }, 300);
    } catch (error) {
      console.error('Error connecting PayPal account:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to connect PayPal account'
      });
    }
  });
  
  // Casino account connection simulation
  app.post('/api/connect/casino', async (req, res) => {
    try {
      const schema = z.object({
        casinoName: z.string(),
        connection: z.boolean()
      });
      
      const { casinoName } = schema.parse(req.body);
      
      // Validate casino name
      if (!['stake', 'rainbet'].includes(casinoName)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid casino selection. Choose either Stake or Rainbet.'
        });
      }
      
      // In a real implementation, we would connect to the casino's API
      // For now, we'll simulate a successful connection
      console.log(`${casinoName} account connected`);
      
      // Add a small delay to simulate network latency
      setTimeout(() => {
        res.status(200).json({ 
          success: true, 
          message: `${casinoName.charAt(0).toUpperCase() + casinoName.slice(1)} account connected successfully`,
          connected: true,
          casino: casinoName
        });
      }, 300);
    } catch (error) {
      console.error('Error connecting casino account:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to connect casino account'
      });
    }
  });
  
  // Crypto wallet address saving
  app.post('/api/connect/crypto-wallet', async (req, res) => {
    try {
      const schema = z.object({
        walletAddress: z.string().min(10), // Basic validation for wallet address length
        connection: z.boolean()
      });
      
      const { walletAddress } = schema.parse(req.body);
      
      // In a real implementation, we would validate the wallet address format
      // and store it securely in the database
      console.log(`Crypto wallet address saved: ${walletAddress.substring(0, 5)}...${walletAddress.substring(walletAddress.length - 5)}`);
      
      // Add a small delay to simulate network latency
      setTimeout(() => {
        res.status(200).json({ 
          success: true, 
          message: 'Crypto wallet address saved successfully'
        });
      }, 300);
    } catch (error) {
      console.error('Error saving crypto wallet address:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to save crypto wallet address. Please check the format and try again.'
      });
    }
  });

  // Multi-platform publishing endpoint
  app.post('/api/publish', isAuthenticated, async (req, res) => {
    try {
      const schema = z.object({
        videoId: z.number(),
        title: z.string().min(1),
        description: z.string(),
        platforms: z.array(z.string())
      });

      const publishData = schema.parse(req.body);
      
      // Get the authenticated user's ID
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }
      
      // Fetch the video to be published
      const video = await storage.getVideoById(publishData.videoId);
      
      if (!video) {
        return res.status(404).json({ message: 'Video not found' });
      }
      
      // Get selected brand info (if available)
      const selectedBrand = await storage.getSelectedBrand();
      
      if (!selectedBrand) {
        return res.status(400).json({ message: 'No brand selected for the video' });
      }
      
      // Get the current video's overlay settings
      const currentVideo = await storage.getCurrentVideo();
      if (!currentVideo) {
        return res.status(400).json({ message: 'No current video found' });
      }
      
      // Process the video to embed the overlay
      console.log('Processing video to embed overlay...');
      
      // Import the video processor
      const { processVideoWithOverlay } = await import('./videoProcessor.js');
      
      // Path to the source video file
      const videoPath = path.join(process.cwd(), video.url.replace(/^\//, ''));
      
      // Path to the overlay image/logo
      const overlayImagePath = selectedBrand.logoUrl;

      // Create overlay data object from current video settings
      const overlayData = {
        brandId: selectedBrand.id,
        customPositioning: !!currentVideo.customPositioning,
        overlayX: currentVideo.overlayX,
        overlayY: currentVideo.overlayY,
        position: currentVideo.overlayPosition,
        overlayPath: overlayImagePath || undefined, // Convert null to undefined
        brand: {
          name: selectedBrand.name,
          overlayGifUrl: selectedBrand.overlayGifUrl || undefined // Convert null to undefined
        }
      };
      
      try {
        // Process the video to embed the overlay
        const { processedVideoPath, extractedFrames } = await processVideoWithOverlay(
          videoPath,
          overlayData
        );
      
        // Log full path before proceeding
        console.log("🎬 Returned processedVideoPath:", processedVideoPath);
      
        // Extract just the filename
        const processedFilename = path.basename(processedVideoPath);
        console.log("📄 Extracted processedFilename:", processedFilename);
      
        // Build full absolute file path
        const absoluteProcessedVideoPath = path.isAbsolute(processedVideoPath)
        ? processedVideoPath
        : path.join(process.cwd(), processedVideoPath.replace(/^\/+/, ''));
      
      
        // 🔍 Extra logs for debugging
        console.log("📦 process.cwd():", process.cwd());
        console.log("📁 Absolute path for fs check:", absoluteProcessedVideoPath);
        console.log("📂 File exists (fs.existsSync):", fs.existsSync(absoluteProcessedVideoPath));
        console.log("🧭 path.resolve:", path.resolve(absoluteProcessedVideoPath));
      
        if (fs.existsSync(absoluteProcessedVideoPath)) {
          const stats = fs.statSync(absoluteProcessedVideoPath);
          console.log("📏 File size:", stats.size, "bytes");
          console.log("📅 Last modified:", stats.mtime);
        } else {
          console.warn("⚠️ File does not exist at expected path:", absoluteProcessedVideoPath);
        }
      
        let passedAIReview = false;
      
        console.log("🧠 Running AI Review on:", absoluteProcessedVideoPath);
      
        try {
          // Utilisation de video.id au lieu du chemin du fichier
          const validationResult = await validateVideo(video.id, selectedBrand.id);
          passedAIReview = validationResult.status === 'accepted';
          if (!passedAIReview) {
            console.warn(`❌ AI review failed. Video may not be relevant to the selected brand.`);
            return res.status(400).json({
              success: false,
              message: "AI review failed. The video may not be relevant to the selected brand.",
            });
          }
          console.log("✅ AI review passed.");
        } catch (clipError) {
          console.error("❌ Error during AI content check:", clipError);
          return res.status(500).json({
            success: false,
            message: "AI content check failed. Please try again later.",
          });
        }
      
        
      
        
        // Results array to track publishing status across platforms
        const results = [];
        
        // Publish to each selected platform
        for (const platform of publishData.platforms) {
          try {
            console.log(`Publishing to ${platform} for user ${userId}`);
            

            const processedVideoUrl = '/' + path.relative(process.cwd(), processedVideoPath);


            const videoData = {
              title: publishData.title,
              description: publishData.description,
              videoUrl: processedVideoUrl,  // Use the processed video with embedded overlay
              thumbnailUrl: video.thumbnailUrl || undefined,
              brandName: selectedBrand.name
            };
            
            // Use the platformApis module to publish to the selected platform
            const { publishVideoToPlatform } = await import('./platformApis.js');
            const result = await publishVideoToPlatform(platform, userId, videoData);
            
            // Store the result
            results.push({
              platform,
              success: result.success,
              postUrl: result.postUrl || null,
              error: result.error || null
            });
            
            // If successful, update the video in the database with platform-specific info
            if (result.success && result.postId && result.postUrl) {
              // Save the published video record in the database
              await storage.createPublishedVideo({
                userId: userId,
                videoId: video.id,
                platform,
                platformPostId: result.postId,
                postUrl: result.postUrl,
                title: publishData.title,
                description: publishData.description,
                brandId: selectedBrand.id,
                publishedAt: new Date()
              });
              
              console.log(`Successfully published to ${platform}, post URL: ${result.postUrl}`);
            } else {
              console.error(`Failed to publish to ${platform}: ${result.error}`);
            }
          } catch (platformError) {
            console.error(`Error publishing to ${platform}:`, platformError);
            
            // Add to results even if there was an error
            results.push({
              platform,
              success: false,
              postUrl: null,
              error: platformError instanceof Error ? platformError.message : `Error publishing to ${platform}`
            });
          }
        }
        
        res.status(200).json({ 
          success: results.some(r => r.success), 
          message: 'Publication process completed',
          results
        });
      } catch (processingError) {
        console.error('Error processing video with overlay:', processingError);
        res.status(500).json({
          success: false,
          message: processingError instanceof Error ? processingError.message : 'Error processing video with overlay'
        });
      }
    } catch (error) {
      console.error('Error with multi-platform publishing:', error);
      res.status(500).json({ 
        success: false, 
        message: error instanceof Error ? error.message : 'Error publishing to platforms'
      });
    }
  });

  // Original API Routes
  app.post('/api/video/upload', isAuthenticated, videoUpload.single('video'), async (req, res) => {
    try {
      // Enhanced logging for mobile upload debugging
      console.log('Video upload attempt from:', 
        req.headers['user-agent'],
        'Mobile header:', req.headers['x-client-platform'],
        'User present:', !!req.user
      );
        
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const filename = req.file.filename;
      const url = `/uploads/${filename}`;
      
      // Get the authenticated user's ID from the session
      let userId = req.user?.id;
      
      // If no user in session but we have user headers (for mobile devices),
      // try to use those as a fallback authentication method
      if (!userId && (req.headers['x-user-id'] || req.body.userId)) {
        const headerUserId = req.headers['x-user-id'] ? 
          parseInt(req.headers['x-user-id'] as string, 10) : 
          parseInt(req.body.userId as string, 10);
          
        if (!isNaN(headerUserId)) {
          console.log('Using user ID from request headers/body for mobile upload:', headerUserId);
          
          // Verify this user exists in the database
          try {
            const user = await storage.getUserById(headerUserId);
            if (user) {
              userId = user.id;
              console.log('Verified user exists:', user.username);
            } else {
              console.log('User not found in database for ID:', headerUserId);
            }
          } catch (userLookupError) {
            console.error('Error looking up user by ID:', userLookupError);
          }
        }
      }
      
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }

      // Store video data with user ID
      const videoData = await storage.createVideo({
        filename,
        url,
        userId,
        overlayPosition: 'top-right',
        overlaySize: 20,
        processedUrl: null, // Initialize with null
        brandId: 17 // Utiliser L'Oréal (ID 17) comme marque par défaut pour éviter la violation de contrainte NOT NULL
      });
      console.log("📦 Responding with videoData:", videoData);

      res.status(201).json(videoData);

    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ message: 'Error uploading file' });
    }
  });

  app.get('/api/video/current', isAuthenticated, async (req, res) => {
    try {
      const video = await storage.getCurrentVideo();
      if (!video) {
        return res.status(404).json({ message: 'No video found' });
      }
      res.json(video);
    } catch (error) {
      console.error('Error fetching current video:', error);
      res.status(500).json({ message: 'Error fetching video' });
    }
  });

  app.get('/api/video/:id', isAuthenticated, async (req, res) => {
    try {
      const videoId = parseInt(req.params.id, 10);
      if (isNaN(videoId)) {
        return res.status(400).json({ message: 'Invalid video ID' });
      }
  
      const video = await storage.getVideoById(videoId);
      if (!video) {
        return res.status(404).json({ message: 'Video not found' });
      }
      
      // Vérifier si la vidéo a une URL traitée (processedUrl)
      if (video.processedUrl) {
        // Si l'URL est une URL S3 ou une URL externe, la renvoyer telle quelle
        if (video.processedUrl.startsWith('http')) {
          console.log(`✅ Returning external processed URL: ${video.processedUrl}`);
        } 
        // Si c'est un chemin local, vérifier que le fichier existe
        else {
          const localPath = path.join(process.cwd(), video.processedUrl.replace(/^\//, ''));
          if (!fs.existsSync(localPath)) {
            console.warn(`⚠️ Local processed video file not found: ${localPath}`);
            // Si le fichier local n'existe pas, utiliser l'URL originale comme fallback
            if (video.url && fs.existsSync(path.join(process.cwd(), video.url.replace(/^\//, '')))) {
              console.log(`⚠️ Using original video as fallback: ${video.url}`);
              video.processedUrl = video.url;
            } else {
              console.error(`❌ Both processed and original video files are missing`);
            }
          } else {
            console.log(`✅ Local processed video file found: ${localPath}`);
          }
        }
      } else if (video.url) {
        // Si pas de processedUrl mais une URL originale, l'utiliser comme fallback
        console.log(`⚠️ No processed URL found, using original URL as fallback: ${video.url}`);
        video.processedUrl = video.url;
      }
  
      res.json(video);
    } catch (error) {
      console.error('Error fetching video by ID:', error);
      res.status(500).json({ message: 'Error fetching video by ID' });
    }
  });
  

  app.get('/api/brands', async (req, res) => {
    try {
      // Récupérer l'ID de l'utilisateur à partir de la session
      const userId = req.session?.user?.id;
      const brands = await storage.getBrands(userId);
      res.json(brands);
    } catch (error) {
      console.error('Error fetching brands:', error);
      res.status(500).json({ message: 'Error fetching brands' });
    }
  });

  app.get('/api/brands/:id', async (req, res) => {
    try {
      const brandId = parseInt(req.params.id, 10);
      if (isNaN(brandId)) {
        return res.status(400).json({ message: 'Invalid brand ID format' });
      }
      
      const brand = await storage.getBrandById(brandId);
      if (!brand) {
        return res.status(404).json({ message: 'Brand not found' });
      }
      
      res.json(brand);
    } catch (error) {
      console.error(`Error fetching brand ${req.params.id}:`, error);
      res.status(500).json({ message: 'Error fetching brand' });
    }
  });

  app.post('/api/video/overlay', isAuthenticated, async (req, res) => {
    try {
      // Validation des données d'entrée avec Zod
      const standardSchema = z.object({
        brandId: z.number(),
        customPositioning: z.literal(false),
        position: z.string(),
        size: z.number().min(10).max(50)
      });
      
      const customSchema = z.object({
        brandId: z.number(),
        customPositioning: z.literal(true),
        position: z.string().optional(),
        size: z.number().min(10).max(50).optional(),
        overlayX: z.number().optional(),
        overlayY: z.number().optional()
      });
      
      const data = z.union([standardSchema, customSchema]).parse(req.body);
      
      // Mise à jour des paramètres d'overlay dans la base de données
      if (data.customPositioning) {
        const x = data.overlayX !== undefined ? data.overlayX : 20;
        const y = data.overlayY !== undefined ? data.overlayY : 20;
        await storage.updateVideoOverlayCustom(data.brandId, x, y);
      } else {
        await storage.updateVideoOverlay(data.brandId, data.position as any, data.size);
      }

      try {
        // Récupération des informations du sponsor
        const selectedBrand = await storage.getBrandById(data.brandId);
        if (!selectedBrand) throw new Error('Selected brand not found');

        // Gestion des fallbacks pour les logos
        const fallbackMap: Record<number, string> = {
          5: '/loreal.png', // L'Oréal
        };
        
        if (!selectedBrand.logoUrl || selectedBrand.logoUrl.includes('wikimedia')) {
          selectedBrand.logoUrl = fallbackMap[data.brandId] || '/beanx-logo.png';
        }
        
        // Correction spécifique pour L'Oréal
        if (data.brandId === 5 && selectedBrand.name !== "L'Oréal") {
          selectedBrand.name = "L'Oréal";
        }
        
        // Récupération de la vidéo en cours
        const currentVideo = await storage.getCurrentVideo();
        if (!currentVideo) throw new Error('No current video found');
        
        const videoId = currentVideo.id;
        const originalVideo = await storage.getVideoById(currentVideo.id);
        if (!originalVideo) throw new Error('Original video not found');

        const videoPath = path.join(process.cwd(), originalVideo.url.replace(/^\//, ''));
        
        // Détermination du chemin du logo à utiliser
        let overlayImagePath;
        if (selectedBrand.logoUrl.startsWith('http')) {
          // URL externe
          overlayImagePath = selectedBrand.logoUrl;
        } else {
          // Essayer le chemin standardisé d'abord
          const brandNameSlug = slugify(selectedBrand.name);
          const standardizedFilename = `${brandNameSlug}logo.png`;
          const standardizedPath = path.join(process.cwd(), 'uploads', 'logos', standardizedFilename);
          
          if (fs.existsSync(standardizedPath)) {
            overlayImagePath = standardizedPath;
          } else {
            // Essayer les chemins alternatifs
            const logoFilename = path.basename(selectedBrand.logoUrl);
            const uploadsLogoPath = path.join(process.cwd(), 'uploads', 'logos', logoFilename);
            const publicLogoPath = path.join(process.cwd(), 'public', selectedBrand.logoUrl.replace(/^\//, ''));
            
            if (fs.existsSync(uploadsLogoPath)) {
              overlayImagePath = uploadsLogoPath;
            } else if (fs.existsSync(publicLogoPath)) {
              overlayImagePath = publicLogoPath;
            } else {
              // Logo par défaut
              overlayImagePath = path.join(process.cwd(), 'public', 'beanx-logo.png');
            }
          }
        }
      
        // Préparation des données pour le traitement
        const overlayData = {
          brandId: data.brandId,
          customPositioning: data.customPositioning,
          overlayX: data.customPositioning ? data.overlayX : 10,
          overlayY: data.customPositioning ? data.overlayY : 10,
          position: data.customPositioning ? undefined : data.position,
          overlayPath: overlayImagePath || undefined,
          brand: {
            name: selectedBrand.name,
            overlayGifUrl: selectedBrand.overlayGifUrl || undefined
          }
        };

        // Validation IA de la vidéo
        const absoluteVideoPath = path.join(process.cwd(), originalVideo.url.replace(/^\//, ''));
        console.log(`🧠 Running AI Review on video ID: ${currentVideo.id} (path: ${absoluteVideoPath})`);
        
        try {
          // Utilisation de currentVideo.id au lieu du chemin du fichier
          const validationResult = await validateVideo(currentVideo.id, data.brandId);
          const passedAIReview = validationResult.status === 'accepted';
          
          if (!passedAIReview) {
            return res.status(400).json({
              success: false,
              message: "AI review failed. Video may not match the brand identity.",
            });
          }
          
          // Réponse immédiate après validation IA
          res.status(200).json({
            success: true,
            message: 'AI review passed ✅ Video processing started in background',
            videoId: currentVideo.id,
            brandId: data.brandId,
            brandName: selectedBrand.name,
            processing: true
          });
          
          // Traitement en arrière-plan
          setImmediate(async () => {
            try {
              // Vérifier si le sponsor a un overlay GIF
              const hasOverlay = selectedBrand && 
                                (overlayData.overlayPath || 
                                 (overlayData.brand && overlayData.brand.overlayGifUrl));
              
              let processedResult;
              
              if (hasOverlay) {
                // Appliquer l'overlay seulement si disponible
                try {
                  processedResult = await processVideoWithOverlay(videoPath, overlayData);
                } catch (overlayError) {
                  console.error('❌ Error applying overlay:', overlayError);
                  // En cas d'erreur, continuer sans overlay
                  processedResult = { 
                    processedVideoPath: videoPath, 
                    s3Url: null
                  };
                }
              } else {
                console.log(`⚠️ No overlay available for sponsor ${selectedBrand.name}. Using original video.`);
                processedResult = { 
                  processedVideoPath: videoPath, 
                  s3Url: null
                };
              }
              
              const { processedVideoPath, s3Url } = processedResult || { 
                processedVideoPath: videoPath, 
                s3Url: null
              };
              
              // URL relative pour l'affichage frontend
              const processedVideoUrl = s3Url || ('/' + path.relative(process.cwd(), processedVideoPath));
              
              // Mise à jour de l'URL dans la base de données
              await storage.updateVideoProcessedUrl(currentVideo.id, processedVideoUrl, s3Url);
              
              // Planification du nettoyage des fichiers temporaires
              const filesToCleanup = [processedVideoPath];
              scheduleCleanup(filesToCleanup, 3600 * 1000); // 1 heure
            } catch (error) {
              console.error('❌ Background processing error:', error);
            }
          });
          
        } catch (validationError) {
          console.error('❌ AI validation error:', validationError);
          return res.status(500).json({
            success: false,
            message: "Error during AI validation process.",
          });
        }
      } catch (innerError) {
        console.error('❌ Error processing overlay:', innerError);
        return res.status(500).json({
          success: false,
          message: "Error processing video overlay.",
        });
      }
    } catch (error) {
      console.error('Error updating overlay:', error);
      return res.status(400).json({
        success: false,
        message: "Invalid overlay configuration.",
      });
    }
  });
  



  app.post('/api/video/publish', isAuthenticated, async (req, res) => {
    try {
      const schema = z.object({
        title: z.string().min(1),
        description: z.string(),
        platform: z.string()
      });

      const { title, description, platform } = schema.parse(req.body);
      
      const result = await storage.publishVideo(title, description, platform);
      
      res.status(200).json(result);
    } catch (error) {
      console.error('Error publishing video:', error);
      res.status(500).json({ message: 'Error publishing video' });
    }
  });

  app.get('/api/videos', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }
      
      const publishedVideos = await db.execute(sql`
        SELECT 
          pv.id, 
          pv.title, 
          pv.description, 
          pv.post_id as "postId", 
          pv.post_url as "postUrl", 
          pv.views, 
          pv.earnings, 
          pv.published_at as "publishedAt", 
          pv.status,
          pv.user_id as "userId",
          v.brand_id as "brandId",
          b.name as "brandName",
          b.logo_url as "brandLogoUrl"
        FROM published_videos pv
        JOIN videos v ON pv.video_id = v.id
        LEFT JOIN brands b ON v.brand_id = b.id
        WHERE pv.user_id = ${userId}
        ORDER BY pv.published_at DESC
      `);
      
      const videos = (publishedVideos as any).rows.map((video: any) => ({
        id: video.id,
        title: video.title,
        description: video.description || '',
        postId: video.postId,
        postUrl: video.postUrl,
        views: video.views || 0,
        earnings: video.earnings || 0,
        publishedAt: video.publishedAt,
        status: video.status,
        userId: video.userId, // Inclure l'ID de l'utilisateur
        brand: {
          id: video.brandId || 0,
          name: video.brandName || 'Unknown',
          logoUrl: video.brandLogoUrl || ''
        }
      }));
      
      res.json(videos);
    } catch (error) {
      console.error('Error fetching videos:', error);
      res.status(500).json({ message: 'Error fetching videos' });
    }
  });

  app.get('/api/earnings/summary', isAuthenticated, async (req, res) => {
    try {
      // Pass the current user's ID from the session to get user-specific earnings
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }
      
      const summary = await storage.getEarningsSummary(userId);
      res.json(summary);
    } catch (error) {
      console.error('Error fetching earnings summary:', error);
      res.status(500).json({ message: 'Error fetching earnings summary' });
    }
  });

  app.post('/api/videos/refresh-stats', isAuthenticated, async (req, res) => {
    try {
      await storage.refreshVideoStats();
      res.status(200).json({ message: 'Stats refreshed successfully' });
    } catch (error) {
      console.error('Error refreshing stats:', error);
      res.status(500).json({ message: 'Error refreshing stats' });
    }
  });

  // 🔍 Get video processing status for gamification polling
  app.get('/api/videos/:videoId/status', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id;
      const videoId = parseInt(req.params.videoId);
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized', message: 'User not authenticated' });
      }
      
      if (!videoId || isNaN(videoId)) {
        return res.status(400).json({ error: 'Bad Request', message: 'Invalid video ID' });
      }
      
      const video = await db.query.videos.findFirst({
        where: and(
          eq(videos.id, videoId),
          eq(videos.userId, userId)
        )
      });
      
      if (!video) {
        return res.status(404).json({ error: 'Not Found', message: 'Video not found' });
      }
      
      // Ensure consistent response format with status field for Railway deployment
      res.json({
        id: video.id,
        processedUrl: video.processedUrl,
        aiAnalysisStatus: video.aiAnalysisStatus,
        aiAnalysisReason: video.aiAnalysisReason,
        isProcessingComplete: !!video.processedUrl,
        // Add explicit status field to make frontend polling more reliable
        status: video.processedUrl ? 'completed' : 'processing'
      });
    } catch (error) {
      console.error('Error fetching video status:', error);
      res.status(500).json({ 
        error: 'Internal Server Error',
        message: 'Error fetching video status'
      });
    }
  });
  
  // Process cashout request 
  app.post('/api/earnings/cashout', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }
      
      // Get the available balance for this specific user
      const summary = await storage.getEarningsSummary(userId);
      const availableBalance = summary.availableBalance;
      
      if (availableBalance <= 0) {
        return res.status(400).json({ message: 'No funds available for cashout' });
      }
      
      // Validate payment method
      const paymentMethod = req.body.paymentMethod;
      if (!paymentMethod) {
        return res.status(400).json({ message: 'Payment method is required' });
      }
      
      // Get processing time based on payment method
      let eta = '2-3 business days';
      if (paymentMethod === 'Crypto') eta = '1-2 business days';
      else if (paymentMethod === 'Stake') eta = 'instant';
      else if (paymentMethod === 'Bank') eta = '3-5 business days';
      
      // Create a payment record
      const now = new Date();
      const paymentRecord = {
        userId: userId,
        // Use first brand id as a placeholder - in a real app this would be more complex
        brandId: 1,
        amount: availableBalance,
        status: 'processing',
        paymentMethod: paymentMethod,
        notes: `Cashout for $${availableBalance.toFixed(2)} via ${paymentMethod}`,
        createdAt: now
      };
      
      // Store the payment record in the database
      await db.insert(paymentRecords).values(paymentRecord);
      
      console.log(`Processed cashout of $${availableBalance.toFixed(2)} for user ID ${userId} via ${paymentMethod}`);
      
      // Record this payment in the user's balance to reset available funds to 0
      await storage.recordCashout(userId, availableBalance);
      
      return res.status(200).json({ 
        message: 'Cashout initiated successfully',
        amount: availableBalance,
        status: 'processing',
        paymentMethod: paymentMethod,
        eta: eta
      });
    } catch (error) {
      console.error('Error processing cashout:', error);
      res.status(500).json({ message: 'Error processing cashout' });
    }
  });
  
  // Fetch payment history - updated to include payment_requests table
  app.get('/api/payments/history', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }
      
      // Get payment history from payment_requests table (Stripe cashouts)
      const stripeCashouts = await db.query.paymentRequests.findMany({
        where: eq(paymentRecords.userId, userId),
        orderBy: [desc(paymentRecords.createdAt)]
      });
      
      // Format the data for the client
      const paymentHistory = stripeCashouts.map((request: any) => ({
        id: request.id,
        amount: request.amount,
        createdAt: request.createdAt,
        status: request.status,
        paymentMethod: 'stripe',
        notes: `Stripe cashout request${request.stripeTransferId ? ` - Transfer ID: ${request.stripeTransferId}` : ''}`
      }));
      
      return res.status(200).json(paymentHistory);
    } catch (error) {
      console.error('Error fetching payment history:', error);
      res.status(500).json({ message: 'Error fetching payment history' });
    }
  });

  // Register our new route modules
  app.use('/api/payment', paymentRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/kyc', kycRoutes);
  app.use('/api/affiliation', affiliationRoutes);
  app.use('/api/bot', botRoutes);
  app.use('/api/autopost', autoPostRoutes);
  app.use('/api/youtube', youtubeRoutes);
  app.use('/api/tiktok', tiktokRoutes);
  app.use('/api/stripe', stripeRouter);
  app.use('/api/earnings', earningsRouter);
  app.use('/api/admin', adminUserRoutes);

  // Une route pour forcer le rechargement de la session utilisateur et effacer le cache
  app.post('/api/auth/refresh-session', isAuthenticated, async (req, res) => {
    try {
      if (!req.session || !req.session.user || !req.user) {
        return res.status(401).json({ message: 'Not authenticated' });
      }
      
      const userId = req.user.id;
      console.log(`Refreshing session for user ID: ${userId}`);
      
      // Obtenir les informations utilisateur fraîches depuis la base de données
      const user = await storage.getUserById(userId);
      
      if (!user) {
        console.error(`User with ID ${userId} not found during session refresh`);
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Recréer la session avec les données utilisateur à jour
      const userSession = {
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.displayName || null,
      };
      
      // Mettre à jour la session
      req.session.user = userSession;
      
      // Forcer l'enregistrement de la session
      req.session.save((err) => {
        if (err) {
          console.error('Session refresh failed:', err);
          return res.status(500).json({ message: 'Failed to refresh session' });
        }
        
        console.log(`Session refreshed successfully for user ${userId}`);
        return res.status(200).json({ 
          message: 'Session refreshed successfully',
          user: userSession 
        });
      });
    } catch (error) {
      console.error('Error refreshing session:', error);
      res.status(500).json({ message: 'Error refreshing session' });
    }
  });

  // YouTube video upload endpoint
  // app.post('/api/youtube/upload', isAuthenticated, uploadToYouTube);

  // User earnings endpoints
  app.get('/api/user/earnings', isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }

      console.log(`[DEBUG] Fetching earnings for user ${userId}`);

      // Get published videos for the user with brand information
      // Utiliser videos comme table principale et faire la jointure avec published_videos
      const videosQuery = await db.execute(sql`
        SELECT 
          pv.id, 
          pv.title, 
          pv.post_id as "videoId", 
          pv.views, 
          pv.earnings, 
          pv.published_at as "publishedAt", 
          pv.platform,
          v.brand_id as "brandId",
          b.name as "brandName",
          b.logo_url as "brandLogoUrl",
          b.payout_per_million as "brandPayoutPerMillion"
        FROM videos v
        JOIN published_videos pv ON v.id = pv.video_id
        LEFT JOIN brands b ON v.brand_id = b.id
        WHERE pv.user_id = ${userId}
        AND (LOWER(pv.status) = 'approved' OR LOWER(pv.status) = 'active')
        ORDER BY pv.published_at DESC
      `);
      
      const userVideos = (videosQuery as any).rows || [];
      
      // Debug brand information
      console.log(`[DEBUG] Found ${userVideos.length} videos for user ${userId}`);
      userVideos.forEach((video: any) => {
        console.log(`[DEBUG] Video: ${video.videoId}, Brand ID: ${video.brandId}, Brand Name: ${video.brandName}`);
      });

      // Calculate totals
      const totalViews = userVideos.reduce((sum: number, video: any) => sum + (video.views || 0), 0);
      const totalEarnings = userVideos.reduce((sum: number, video: any) => sum + (video.earnings || 0), 0);
      
      // Format the response
      return res.status(200).json({
        totalEarnings: parseFloat(totalEarnings.toFixed(2)),
        totalViews,
        availableBalance: parseFloat(totalEarnings.toFixed(2)), // In a real app, this would account for withdrawals
        videos: userVideos.map((video: any) => {
          // Correct handling of the date - ensure it's a proper Date object or use a string directly
          let publishedDate = video.publishedAt;
          // If publishedAt is a string, keep it as is; otherwise try to format it properly
          if (publishedDate instanceof Date) {
            publishedDate = publishedDate.toISOString();
          } else if (publishedDate) {
            // If it's not a Date but exists, ensure it's a string
            publishedDate = String(publishedDate);
          } else {
            // Default fallback
            publishedDate = new Date().toISOString();
          }

          return {
            title: video.title,
            videoId: video.videoId,
            views: video.views || 0,
            earnings: parseFloat((video.earnings || 0).toFixed(2)),
            publishedAt: publishedDate,
            brandId: video.brandId,
            brandName: video.brandName || "Unknown", // Fallback uniquement si null
            brandLogoUrl: video.brandLogoUrl,
            brandPayoutPerMillion: video.brandPayoutPerMillion
          };
        })
      });
    } catch (error) {
      console.error('Error fetching user earnings:', error);
      return res.status(500).json({ message: 'Failed to fetch earnings data' });
    }
  });

  // Refresh user earnings stats manually
  app.post('/api/user/earnings/refresh', isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'User not authenticated' });
      }

      // Get YouTube videos for the user
      const youtubeVideos = await db
        .select({
          id: publishedVideos.id,
          videoId: publishedVideos.postId,
          accessToken: connectedAccounts.accessToken,
          refreshToken: connectedAccounts.refreshToken
        })
        .from(publishedVideos)
        .innerJoin(
          connectedAccounts,
          and(
            eq(connectedAccounts.userId, publishedVideos.userId),
            or(
              eq(connectedAccounts.platform, 'youtube'),
              eq(connectedAccounts.platform, 'google')
            )
          )
        )
        .where(
          and(
            eq(publishedVideos.userId, userId),
            eq(publishedVideos.platform, 'youtube')
          )
        );

      if (youtubeVideos.length === 0) {
        return res.status(200).json({ 
          message: 'No YouTube videos found to refresh',
          updated: 0
        });
      }

      // Initialize YouTube API client with the user's refresh token
      const oauth2Client = new google.auth.OAuth2(
        process.env.YOUTUBE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID,
        process.env.YOUTUBE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET,
        getYouTubeRedirectUri()
      );

      // Set credentials with the refresh token
      oauth2Client.setCredentials({
        refresh_token: youtubeVideos[0].refreshToken
      });

      // Initialize YouTube API client
      const youtube = google.youtube({
        version: 'v3',
        auth: oauth2Client
      });

      // Update stats for each video
      let updatedCount = 0;
      for (const video of youtubeVideos) {
        try {
          // Get video statistics from YouTube API
          const response = await youtube.videos.list({
            part: ['statistics'],
            id: [video.videoId]
          });

          if (response.data.items && response.data.items.length > 0) {
            const viewCount = parseInt(response.data.items[0].statistics?.viewCount || '0', 10);
            
            // Calculate earnings based on views (CPM model: $2 per 1000 views)
            const earnings = (viewCount / 1000) * 2;

            // Update the video in the database
            await db
              .update(publishedVideos)
              .set({
                views: viewCount,
                earnings: earnings
                // Removed lastUpdated and lastViewCheck fields that don't exist in the schema
              })
              .where(eq(publishedVideos.id, video.id));

            updatedCount++;
          }
        } catch (videoError) {
          console.error(`Error updating stats for video ${video.videoId}:`, videoError);
          // Continue with other videos even if one fails
        }
      }

      return res.status(200).json({
        message: `Successfully refreshed stats for ${updatedCount} YouTube videos`,
        updated: updatedCount
      });
    } catch (error) {
      console.error('Error refreshing earnings stats:', error);
      return res.status(500).json({ message: 'Failed to refresh earnings stats' });
    }
  });

  // Cashout API endpoint
  app.post('/api/cashout', isAuthenticated, async (req, res) => {
    try {
      // Forward the request to the stripe cashout endpoint
      const response = await fetch(`${req.protocol}://${req.get('host')}/api/stripe/cashout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': req.headers.cookie || ''
        }
      });
      
      // Récupérer la réponse et la transmettre telle quelle
      const data = await response.json();
      res.status(response.status).json(data);
    } catch (error) {
      console.error('Error processing cashout:', error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to process cashout'
      });
    }
  });

  // Endpoint pour récupérer une vidéo spécifique
  app.get('/api/video/:id', isAuthenticated, async (req, res) => {
    try {
      const videoId = parseInt(req.params.id);
      if (isNaN(videoId)) {
        return res.status(400).json({ message: 'Invalid video ID' });
      }
      
      const video = await storage.getVideoById(videoId);
      console.log(`Found video with ID ${videoId}:`, video);
      
      if (!video) {
        return res.status(404).json({ message: 'Video not found' });
      }
      
      // Vérifier si la vidéo traitée existe sur le disque
      if (video.processedUrl) {
        const localPath = path.join(process.cwd(), video.processedUrl.replace(/^\//, ''));
        if (fs.existsSync(localPath)) {
          console.log("✅ Local processed video file found:", localPath);
        } else {
          console.warn("⚠️ Processed video file not found on disk:", localPath);
        }
      }
      
      res.status(200).json(video);
    } catch (error) {
      console.error('Error retrieving video:', error);
      res.status(500).json({ message: 'Error retrieving video' });
    }
  });
  
  // Endpoint pour vérifier le statut de traitement d'une vidéo
  app.get('/api/video/:id/status', isAuthenticated, async (req, res) => {
    try {
      const videoId = parseInt(req.params.id);
      if (isNaN(videoId)) {
        return res.status(400).json({ message: 'Invalid video ID' });
      }
      
      const video = await storage.getVideoById(videoId);
      
      if (!video) {
        return res.status(404).json({ message: 'Video not found' });
      }
      
      // Déterminer si le fichier existe et son format
      let fileExists = false;
      let fileFormat = "unknown";
      
      // Vérifier si la vidéo a une URL traitée
      if (video.processedUrl) {
        // Déterminer le format du fichier
        if (video.processedUrl.toLowerCase().endsWith('.mp4')) {
          fileFormat = "mp4";
        } else if (video.processedUrl.toLowerCase().endsWith('.mov')) {
          fileFormat = "mov";
        }
        
        // Vérifier si c'est une URL externe (S3)
        const isExternalUrl = video.processedUrl.startsWith('http://') || 
                              video.processedUrl.startsWith('https://');
        
        if (isExternalUrl) {
          // Pour les URLs externes (S3), on considère que le fichier existe
          fileExists = true;
          console.log(`✅ External processed URL detected: ${video.processedUrl}`);
        } else {
          // Pour les fichiers locaux, vérifier s'ils existent sur le disque
          const localPath = path.join(process.cwd(), video.processedUrl.replace(/^\//, ''));
          fileExists = fs.existsSync(localPath);
          
          if (fileExists) {
            console.log("✅ Local processed video file found:", localPath);
          } else {
            console.warn("⚠️ Processed video file not found on disk:", localPath);
          }
        }
      }
      
      // Déterminer l'URL à utiliser en fonction du statut
      let urlToUse = video.url; // URL par défaut (originale)
      let status = video.status || "pending";
      
      // Si la vidéo est publiée et a une URL externe, l'utiliser en priorité
      if (status === "published" && video.externalUrl) {
        urlToUse = video.externalUrl;
        console.log(`✅ Using external URL for published video: ${urlToUse}`);
      } 
      // Sinon, si la vidéo est prête ou en cours de publication et a une URL traitée, l'utiliser
      else if ((status === "ready" || status === "publishing") && video.processedUrl && fileExists) {
        urlToUse = video.processedUrl;
        console.log(`✅ Using processed URL for video: ${urlToUse}`);
      } 
      // Si la vidéo est en traitement mais a une URL traitée, l'utiliser
      else if (status === "processing" && video.processedUrl && fileExists) {
        urlToUse = video.processedUrl;
        console.log(`✅ Using processed URL for video in processing: ${urlToUse}`);
      }
      // Sinon, utiliser l'URL originale (déjà définie par défaut)
      
      // Vérifier si le nettoyage est prévu et pas encore exécuté
      const cleanupScheduled = video.cleanupAt !== null && video.cleanupAt !== undefined;
      const cleanupDue = cleanupScheduled && video.cleanupAt && new Date() > new Date(video.cleanupAt);
      
      // Logs pour le suivi
      console.log(`📊 Video ${videoId} status: ${status}, fileExists: ${fileExists}, cleanupScheduled: ${cleanupScheduled}, cleanupDue: ${cleanupDue}`);
      
      // Réponse avec toutes les informations
      res.status(200).json({
        id: video.id,
        status: status,
        url: video.url,
        processedUrl: video.processedUrl,
        externalUrl: video.externalUrl,
        urlToUse: urlToUse, // L'URL que le frontend devrait utiliser
        fileExists,
        fileFormat,
        brandId: video.brandId,
        cleanupAt: video.cleanupAt,
        cleanupScheduled,
        cleanupDue
      });
    } catch (error) {
      console.error('Error checking video status:', error);
      res.status(500).json({ message: 'Error checking video status' });
    }
  });

  // Endpoint pour récupérer les critères d'une marque
  app.get('/api/brands/:id/criteria', async (req, res) => {
    try {
      const brandId = parseInt(req.params.id, 10);
      
      if (isNaN(brandId)) {
        return res.status(400).json({ message: 'ID de marque invalide' });
      }
      
      // Récupérer la marque depuis la base de données
      const brandResult = await db.execute(sql`
        SELECT 
          criteria_line1,
          criteria_line2,
          criteria_line3
        FROM brands
        WHERE id = ${brandId}
      `);
      
      if (!brandResult.rows || brandResult.rows.length === 0) {
        return res.status(404).json({ message: 'Marque non trouvée' });
      }
      
      const brand = brandResult.rows[0];
      
      // Valeurs par défaut si les critères sont null
      const defaultLine1 = 'La vidéo doit être en rapport avec la thématique du sponsor.';
      const defaultLine2 = 'Le contenu doit être original et de haute qualité.';
      const fixedLine3 = 'Respecter les droits d\'auteur et propriété intellectuelle.';
      
      // Construire la réponse avec les critères
      const criteria = {
        line1: brand.criteria_line1 || defaultLine1,
        line2: brand.criteria_line2 || defaultLine2,
        line3: fixedLine3 // Toujours utiliser la ligne fixe, même si la BD contient autre chose
      };
      
      res.json({ criteria });
    } catch (error) {
      console.error('Erreur lors de la récupération des critères de la marque:', error);
      res.status(500).json({ message: 'Erreur serveur lors de la récupération des critères' });
    }
  });

  return server;
}

// Helper function to save YouTube refresh token
async function saveYouTubeRefreshToken(
  userId: number, 
  refreshToken: string, 
  accessToken: string,
  channelTitle: string,
  channelId: string
) {
  try {
    // Check if user already has a YouTube connection
    const [existingAccount] = await db.select()
      .from(connectedAccounts)
      .where(
        and(
          eq(connectedAccounts.userId, userId),
          eq(connectedAccounts.platform, 'youtube')
        )
      );

    const profileData = {
      channelTitle,
      channelId,
      email: `${channelId}@youtube.com`, // Placeholder email using channel ID
      scopes: [
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube.readonly'
      ]
    };

    if (existingAccount) {
      // Only update the refresh token if it's not already set
      // (Google only provides it on the first authorization)
      await db.update(connectedAccounts)
        .set({
          accessToken,
          refreshToken: refreshToken || existingAccount.refreshToken,
          profileData
        })
        .where(eq(connectedAccounts.id, existingAccount.id));
    } else {
      // Create new connected account
      await db.insert(connectedAccounts)
        .values({
          userId,
          platform: 'youtube',
          accessToken,
          refreshToken,
          platformUserId: channelId,
          profileData
        });
    }
  } catch (error) {
    console.error('Error saving YouTube refresh token:', error);
    throw error;
  }
}