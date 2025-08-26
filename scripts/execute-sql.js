import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function executeSqlFile(filePath) {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log(`Reading SQL file: ${filePath}`);
    const sql = fs.readFileSync(filePath, 'utf8');
    
    console.log('Executing SQL...');
    await pool.query(sql);
    
    console.log('✅ SQL executed successfully');
  } catch (error) {
    console.error('❌ Error executing SQL:', error);
  } finally {
    await pool.end();
  }
}

// Get the SQL file path from command line argument
const sqlFile = process.argv[2];
if (!sqlFile) {
  console.error('⚠️ Please provide the SQL file path as an argument');
  console.log('Usage: node execute-sql.js path/to/sql/file.sql');
  process.exit(1);
}

const filePath = path.resolve(__dirname, '..', sqlFile);
executeSqlFile(filePath); 