import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function fixDatabaseStructure() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Connecting to database...');
    
    // Vérifier si la colonne is_approved existe
    console.log('Checking if is_approved column exists...');
    const isApprovedExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='users' AND column_name='is_approved'
    `);
    
    // Si la colonne n'existe pas, l'ajouter
    if (isApprovedExists.rowCount === 0) {
      console.log('Adding is_approved column...');
      await pool.query(`
        ALTER TABLE users ADD COLUMN is_approved BOOLEAN DEFAULT FALSE;
      `);
      console.log('✅ is_approved column added');
    } else {
      console.log('✅ is_approved column already exists');
    }
    
    // Vérifier si la colonne approval_status existe
    console.log('Checking if approval_status column exists...');
    const approvalStatusExists = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='users' AND column_name='approval_status'
    `);
    
    // Si la colonne n'existe pas, l'ajouter
    if (approvalStatusExists.rowCount === 0) {
      console.log('Adding approval_status column...');
      await pool.query(`
        ALTER TABLE users ADD COLUMN approval_status TEXT DEFAULT 'pending';
      `);
      console.log('✅ approval_status column added');
    } else {
      console.log('✅ approval_status column already exists');
    }
    
    // Mettre à jour les utilisateurs qui ont is_approved NULL
    console.log('Updating users with NULL is_approved...');
    await pool.query(`
      UPDATE users 
      SET is_approved = FALSE 
      WHERE is_approved IS NULL;
    `);
    console.log('✅ Updated users with NULL is_approved');
    
    // Mettre à jour les utilisateurs qui ont approval_status NULL
    console.log('Updating users with NULL approval_status...');
    await pool.query(`
      UPDATE users 
      SET approval_status = 'pending' 
      WHERE approval_status IS NULL;
    `);
    console.log('✅ Updated users with NULL approval_status');
    
    // Vérifier les utilisateurs mis à jour
    console.log('\nChecking updated users...');
    const updatedUsers = await pool.query(`
      SELECT id, username, email, is_approved, approval_status
      FROM users
      WHERE role = 'user'
      ORDER BY created_at DESC
      LIMIT 10;
    `);
    
    console.log(`Found ${updatedUsers.rowCount} users after update:`);
    updatedUsers.rows.forEach((user, index) => {
      console.log(`[${index + 1}] ${user.username} (${user.email}) - is_approved: ${user.is_approved}, approval_status: ${user.approval_status}`);
    });
    
  } catch (error) {
    console.error('❌ Error fixing database structure:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

fixDatabaseStructure(); 