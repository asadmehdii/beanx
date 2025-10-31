import express, { Request, Response, NextFunction } from "express";
import session from "express-session";
import pgSession from "connect-pg-simple";
import cors from "cors";
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import dotenv from "dotenv";
import { updateYouTubeStats, setupCronJobs } from './cron.js';
import * as nodeCron from 'node-cron';
dotenv.config();

import { registerRoutes } from "./routes.js";
import path from 'path';
import { pool } from "./db.js"
import { getAllBrands, getBrandById } from './routes/brands.js';
// Import routes
import adminRoutes from './routes/admin.js';
import overlaysRoutes from './routes/overlays.js';
import sponsorRoutes from './routes/sponsor.js';
// Import and validate Stripe config
import "./validateStripeConfig.js";

// TODO: For Railway deployment, ensure these environment variables are set:
// - DATABASE_URL: Your Neon PostgreSQL connection string
// - SESSION_SECRET: A strong random string for session security
// - PORT: Will be set automatically by Railway

// Session configuration
const sessionOptions = {
  secret: process.env.SESSION_SECRET || 'dev-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
};

// Sponsor session configuration (separate cookie)
const sponsorSessionOptions = {
  ...sessionOptions,
  name: 'sponsor.sid', // Different cookie name
  cookie: {
    ...sessionOptions.cookie,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  },
};

const app = express();

// Port for the server, default to 5001
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 5001;

// Apply sessions
app.use(session(sessionOptions));

// Apply sponsor sessions to sponsor routes only
app.use('/api/sponsor', session(sponsorSessionOptions));

// Add JSON body parsing middleware
app.use(express.json());

// Add CORS middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://beanx.com', /\.beanx\.com$/] 
    : 'http://localhost:5173',
  credentials: true,
}));

// Add logging middleware
app.use((req, _res, next) => {
  const timestamp = new Date().toLocaleTimeString();
  console.log(`${timestamp} [express] ${req.method} ${req.url}`);
  next();
});

// Health check endpoints for Railway
app.get('/healthz', async (req: Request, res: Response) => {
  try {
    // Check database connection
    const dbStatus = await checkDatabaseConnection();
    
    // Check environment variables
    const envStatus = checkEnvironmentVariables();
    
    const healthStatus = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      database: dbStatus,
      environment_variables: envStatus,
      version: process.env.npm_package_version || '1.0.0'
    };
    
    res.status(200).json(healthStatus);
  } catch (error) {
    const errorStatus = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      uptime: process.uptime()
    };
    
    res.status(503).json(errorStatus);
  }
});

app.get('/api/health', async (req: Request, res: Response) => {
  try {
    // Check database connection
    const dbStatus = await checkDatabaseConnection();
    
    // Check environment variables
    const envStatus = checkEnvironmentVariables();
    
    const healthStatus = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      error: null,
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      database: dbStatus,
      environment_variables: envStatus,
      version: process.env.npm_package_version || '1.0.0'
    };
    
    res.status(200).json(healthStatus);
  } catch (error) {
    const errorStatus = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      uptime: process.uptime()
    };
    
    res.status(503).json(errorStatus);
  }
});

// Database health check function
async function checkDatabaseConnection() {
  try {
    // Simple query to test database connection
    if (!pool) {
      throw new Error('Database pool not initialized');
    }
    const result = await pool.query('SELECT 1 as test');
    return {
      status: 'connected',
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    return {
      status: 'disconnected',
      error: error instanceof Error ? error.message : 'Database connection failed',
      timestamp: new Date().toISOString()
    };
  }
}

// Environment variables check function
function checkEnvironmentVariables() {
  const requiredVars = [
    'DATABASE_URL',
    'SESSION_SECRET'
  ];
  
  const optionalVars = [
    'NODE_ENV',
    'PORT',
    'STRIPE_SECRET_KEY',
    'YOUTUBE_CLIENT_ID',
    'TIKTOK_CLIENT_KEY'
  ];
  
  const missing = requiredVars.filter(varName => !process.env[varName]);
  const present = requiredVars.filter(varName => process.env[varName]);
  const optional = optionalVars.filter(varName => process.env[varName]);
  
  return {
    required: {
      present: present.length,
      missing: missing.length,
      missing_vars: missing
    },
    optional: {
      present: optional.length,
      total: optionalVars.length
    }
  };
}

// Ajouter les routes pour les marques
app.get('/api/brands', getAllBrands);
app.get('/api/brands/:id', getBrandById);

// Apply routes - SUPPRIMÉ LA LIGNE PROBLÉMATIQUE ICI
// app.use('/api', registerRoutes(app));
app.use('/api/admin', adminRoutes);
app.use('/api/admin/overlays', overlaysRoutes);
app.use('/api/sponsor', sponsorRoutes);

// Initialize cron jobs
const initializeCronJobs = () => {
  // Schedule YouTube stats update job to run every 3 hours
  nodeCron.schedule('0 */3 * * *', async () => {
    console.log(`${new Date().toISOString()} [cron] Running scheduled YouTube stats update`);
    try {
      const result = await updateYouTubeStats();
      console.log(`${new Date().toISOString()} [cron] YouTube stats update completed:`, result);
    } catch (error) {
      console.error(`${new Date().toISOString()} [cron] YouTube stats update failed:`, error);
    }
  });
  
  // Configure file cleanup cron jobs
  setupCronJobs();
  
  console.log(`${new Date().toISOString()} [cron] Scheduled jobs initialized`);
};

// Start the server
(async () => {
  console.log(`${new Date().toISOString()} [express] Starting server initialization...`);
  
  // Log environment information
  console.log(`${new Date().toISOString()} [express] Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`${new Date().toISOString()} [express] Port: ${PORT}`);
  console.log(`${new Date().toISOString()} [express] Database URL: ${process.env.DATABASE_URL ? 'Set' : 'Not set'}`);
  
  try {
    const server = await registerRoutes(app);
    console.log(`${new Date().toISOString()} [express] Routes registered successfully`);

    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      
      console.log(`${new Date().toISOString()} [express] Error handler caught: ${message}`, "error");
      res.status(status).json({ message });
      throw err;
    });

    // importantly only setup vite in development and after
    // setting up all the other routes so the catch-all route
    // doesn't interfere with the other routes
    if (app.get("env") === "development") {
      console.log(`${new Date().toISOString()} [express] Development mode - Vite setup skipped`);
    } else {
      console.log(`${new Date().toISOString()} [express] Setting up static file serving`);
      
      // Add static file serving for frontend - serve from dist directory
     // Add static file serving for frontend - serve from dist directory
app.use(express.static(path.join(process.cwd(), '../dist')));

// Serve index.html for all non-API routes (SPA routing)
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(process.cwd(), '../dist', 'index.html'));
  }
});
      console.log(`${new Date().toISOString()} [express] Static file serving setup complete`);
    }

    // Start the server
    server.listen({
      port: PORT,
      // In production (like Railway), we need to listen on all interfaces (0.0.0.0)
      // instead of just localhost to accept external connections
      host: process.env.NODE_ENV === "production" ? "0.0.0.0" : "localhost",
    }, () => {
      console.log(`${new Date().toISOString()} [express] Server started successfully on port ${PORT}`);
      console.log(`${new Date().toISOString()} [express] Health check available at /healthz`);
      console.log(`${new Date().toISOString()} [express] Environment: ${process.env.NODE_ENV || 'development'}`);
    });
    
    // Initialize cron jobs
    initializeCronJobs();
  } catch (error) {
    console.error(`${new Date().toISOString()} [express] Server initialization failed:`, error);
    process.exit(1);
  }
})();