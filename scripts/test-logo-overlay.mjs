import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function testLogoOverlay() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Connecting to database...');
    
    // 1. Récupérer une marque de la base de données
    console.log('Fetching a brand from the database...');
    const brandResult = await pool.query(`
      SELECT id, name, logo_url 
      FROM brands 
      LIMIT 1
    `);
    
    if (brandResult.rows.length === 0) {
      console.error('❌ No brand found in the database');
      process.exit(1);
    }
    
    const brand = brandResult.rows[0];
    console.log(`✅ Found brand: ${brand.name} (ID: ${brand.id}), Logo URL: ${brand.logo_url}`);
    
    // 2. Trouver une vidéo de test
    console.log('Looking for a test video...');
    const uploadsDir = path.join(process.cwd(), 'uploads');
    
    if (!fs.existsSync(uploadsDir)) {
      console.error('❌ Uploads directory does not exist');
      process.exit(1);
    }
    
    const files = fs.readdirSync(uploadsDir);
    const videoFiles = files.filter(file => file.endsWith('.mp4'));
    
    if (videoFiles.length === 0) {
      console.error('❌ No MP4 videos found in the uploads directory');
      process.exit(1);
    }
    
    const videoFile = videoFiles[0];
    const videoPath = path.join(uploadsDir, videoFile);
    console.log(`✅ Using test video: ${videoPath}`);
    
    // 3. Construire le chemin du logo
    let logoPath;
    const logoFilename = path.basename(brand.logo_url);
    const uploadsLogoPath = path.join(process.cwd(), 'uploads', 'logos', logoFilename);
    const publicLogoPath = path.join(process.cwd(), 'public', brand.logo_url.replace(/^\//, ''));
    
    // Vérifier si le logo existe dans /uploads/logos/
    if (fs.existsSync(uploadsLogoPath)) {
      logoPath = uploadsLogoPath;
      console.log(`✅ Using uploaded logo from: ${logoPath}`);
    } 
    // Sinon vérifier s'il existe dans /public/
    else if (fs.existsSync(publicLogoPath)) {
      logoPath = publicLogoPath;
      console.log(`✅ Using public logo from: ${logoPath}`);
    } 
    // Sinon utiliser le logo par défaut
    else {
      const defaultLogo = path.join(process.cwd(), 'public', 'beanx-logo.png');
      if (fs.existsSync(defaultLogo)) {
        logoPath = defaultLogo;
        console.log(`⚠️ Logo not found, using default logo: ${logoPath}`);
      } else {
        console.error('❌ No logo found');
        process.exit(1);
      }
    }
    
    // 4. Tester manuellement le chemin du logo
    console.log('Testing logo path...');
    if (fs.existsSync(logoPath)) {
      console.log(`✅ Logo exists at path: ${logoPath}`);
      const stats = fs.statSync(logoPath);
      console.log(`✅ Logo file size: ${stats.size} bytes`);
    } else {
      console.error(`❌ Logo file does not exist at path: ${logoPath}`);
    }
    
    console.log('Logo path test completed successfully.');
    
  } catch (error) {
    console.error('❌ Error testing logo path:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

testLogoOverlay(); 