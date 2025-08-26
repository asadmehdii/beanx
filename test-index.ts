import express, { Request, Response, NextFunction } from "express";
import session from "express-session";
import pgSession from "connect-pg-simple";
import cors from "cors";
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import dotenv from "dotenv";
import { updateYouTubeStats } from './cron';
import * as nodeCron from 'node-cron';
dotenv.config();

import { registerRoutes } from "./routes";
import { setupVite, serveStatic } from "./vite";
import { pool } from "./db"
import { getAllBrands, getBrandById } from './routes/brands';
// Import and validate Stripe config
import "./validateStripeConfig";

const app = express();

console.log('Test successful');
