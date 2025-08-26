import express, { Request, Response, NextFunction } from "express";
import session from "express-session";
import pgSession from "connect-pg-simple";
import cors from "cors";
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import dotenv from "dotenv";
import { updateYouTubeStats } from './cron.js';
import * as nodeCron from 'node-cron';
dotenv.config();

import { registerRoutes } from "./routes.js";

import { pool } from "./db.js"
import { getAllBrands, getBrandById } from './routes/brands.js';
// Import and validate Stripe config
// import "./validateStripeConfig.ts.js";

const app = express();

// Port for the server, default to 5001
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 5001;

// Configure session middleware
const sessionMiddleware = session({
  store: new (pgSession(session))({
    pool: pool as any || undefined,
    tableName: "sessions",
  }),
  secret: process.env.SESSION_SECRET || "your-secret-key",
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
  },
});

// Add session middleware
app.use(sessionMiddleware);

// Add JSON body parsing middleware
app.use(express.json());

// Add CORS middleware
app.use(cors({
  origin: process.env.NODE_ENV === "development" ? "http://localhost:5001" : "https://beanx.com",
  credentials: true,
}));

// Add logging middleware
app.use((req, _res, next) => {
  const timestamp = new Date().toLocaleTimeString();
  console.log(`${timestamp} [express] ${req.method} ${req.url}`);
  next();
});

// Ajouter les routes pour les marques
app.get('/api/brands', getAllBrands);
app.get('/api/brands/:id', getBrandById);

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
  
  console.log(`${new Date().toISOString()} [cron] Scheduled jobs initialized`);
};

// Start the server
(async () => {
  console.log(`${new Date().toISOString()} [express] Starting server initialization...`);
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

    // Static file serving setup removed for Railway deployment

    // Start the server
    server.listen({
      port: PORT,
      host: "localhost",
    }, () => {
      console.log(`${new Date().toISOString()} [express] serving on port ${PORT}`);
    });
    
    // Initialize cron jobs
    initializeCronJobs();
  } catch (error) {
    console.error(`${new Date().toISOString()} [express] Server initialization failed:`, error);
    process.exit(1);
  }
})();