import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function testDatabaseConnection() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Attempting to connect to database...');
    const result = await pool.query('SELECT NOW()');
    console.log('✅ Database connection successful!');
    console.log('Current database time:', result.rows[0].now);
    
    // Test query to get pending creators
    console.log('\nTesting query to get pending creators...');
    const creatorsResult = await pool.query(`
      SELECT id, username, email, approval_status, is_approved
      FROM users
      WHERE role = 'user' AND 
        (approval_status = 'pending' OR 
         approval_status IS NULL OR 
         is_approved = false OR 
         is_approved IS NULL)
      ORDER BY created_at DESC
    `);
    
    console.log(`Found ${creatorsResult.rowCount} pending creators`);
    
    if (creatorsResult.rowCount > 0) {
      console.log('\nFirst 5 pending creators:');
      creatorsResult.rows.slice(0, 5).forEach((creator, index) => {
        console.log(`[${index + 1}] ${creator.username} (${creator.email}) - Status: ${creator.approval_status || 'NULL'}, isApproved: ${creator.is_approved === null ? 'NULL' : creator.is_approved}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Database connection failed:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

testDatabaseConnection(); 