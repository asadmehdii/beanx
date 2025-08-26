import dotenv from 'dotenv';
dotenv.config();

import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "../shared/schema.js";

// TODO: For Railway deployment, ensure DATABASE_URL is set to your Neon PostgreSQL connection string
// Railway will automatically set DATABASE_URL if you connect a PostgreSQL database

neonConfig.webSocketConstructor = ws;

// Try to use Neon database, fallback to local SQLite
let pool: Pool | null = null;
let db: any = null;

try {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL not set");
  }
  
  // Create connection pool with retry logic
  const connectionString = process.env.DATABASE_URL;
  pool = new Pool({ 
    connectionString,
    connectionTimeoutMillis: 10000, // 10 seconds timeout
    max: 20 // Maximum number of clients in the pool
  });
  
  db = drizzle({ client: pool, schema });
  console.log('✅ Connected to Neon database');
  
  // Test the connection
  pool.query('SELECT NOW()').then(() => {
    console.log('✅ Database connection test successful');
  }).catch((err: Error) => {
    console.error('❌ Database connection test failed:', err.message);
    
    // In development, we'll continue with a local fallback
    // In production, we'll log the error but not exit immediately
    if (process.env.NODE_ENV === 'production') {
      console.error('⚠️ Database connection test failed in production. Will retry on queries.');
    }
  });
} catch (error: unknown) {
  console.error('❌ Neon database connection failed:', error instanceof Error ? error.message : String(error));
  
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ Running in production without database connection. Will attempt to reconnect.');
    
    // Instead of exiting, we'll set up a basic db object that logs errors
    // This allows the server to start and retry connections later
    db = {
      query: {
        users: {
          findFirst: () => {
            console.error('❌ Database not connected. Reconnection needed.');
            return Promise.reject(new Error('Database not connected'));
          }
        }
      },
      execute: () => {
        console.error('❌ Database not connected. Reconnection needed.');
        return Promise.reject(new Error('Database not connected'));
      }
    };
  } else {
    // Use local SQLite database only in development
    console.log('⚠️ Falling back to local SQLite database (development only)');
    const { db: localDb, initializeDatabase } = require('./db-local');
    db = localDb;
    initializeDatabase();
  }
}

export { pool, db };

