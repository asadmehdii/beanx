import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from "../shared/schema.js";

// Create SQLite database
const sqlite = new Database('local.db');

// Create drizzle instance
export const db = drizzle(sqlite, { schema });

// Initialize database with basic tables
export function initializeDatabase() {
  // Create users table
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      passwordHash TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create admin_users table
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      passwordHash TEXT NOT NULL,
      role TEXT DEFAULT 'admin',
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create sessions table
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      sid TEXT PRIMARY KEY,
      sess TEXT NOT NULL,
      expire DATETIME NOT NULL
    )
  `);

  // Insert a test admin user if it doesn't exist
  const adminExists = sqlite.prepare('SELECT id FROM admin_users WHERE username = ?').get('admin');
  if (!adminExists) {
    const bcrypt = require('bcrypt');
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    sqlite.prepare('INSERT INTO admin_users (username, passwordHash, role) VALUES (?, ?, ?)').run('admin', hashedPassword, 'admin');
    console.log('✅ Test admin user created: admin / admin123');
  }

  // Insert a test user if it doesn't exist
  const userExists = sqlite.prepare('SELECT id FROM users WHERE username = ?').get('testuser');
  if (!userExists) {
    const bcrypt = require('bcrypt');
    const hashedPassword = bcrypt.hashSync('password123', 10);
    sqlite.prepare('INSERT INTO users (username, email, passwordHash) VALUES (?, ?, ?)').run('testuser', 'test@example.com', hashedPassword);
    console.log('✅ Test user created: testuser / password123');
  }

  console.log('✅ Local database initialized');
} 