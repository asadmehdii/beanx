import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function uploadTestLogo() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Connecting to database...');
    
    // 1. Récupérer la marque Rainbet
    console.log('Fetching Rainbet brand from the database...');
    const brandResult = await pool.query(`
      SELECT id, name, logo_url 
      FROM brands 
      WHERE name = 'Rainbet'
      LIMIT 1
    `);
    
    if (brandResult.rows.length === 0) {
      console.error('❌ Rainbet brand not found in the database');
      process.exit(1);
    }
    
    const brand = brandResult.rows[0];
    console.log(`✅ Found brand: ${brand.name} (ID: ${brand.id}), Logo URL: ${brand.logo_url}`);
    
    // 2. Créer le dossier uploads/logos s'il n'existe pas
    const logosDir = path.join(process.cwd(), 'uploads', 'logos');
    if (!fs.existsSync(logosDir)) {
      fs.mkdirSync(logosDir, { recursive: true });
      console.log(`✅ Created logos directory: ${logosDir}`);
    }
    
    // 3. Copier le logo par défaut vers uploads/logos
    const defaultLogo = path.join(process.cwd(), 'public', 'beanx-logo.png');
    const newLogoPath = path.join(logosDir, `rainbet-logo-${Date.now()}.png`);
    
    if (!fs.existsSync(defaultLogo)) {
      console.error(`❌ Default logo not found: ${defaultLogo}`);
      process.exit(1);
    }
    
    fs.copyFileSync(defaultLogo, newLogoPath);
    console.log(`✅ Copied logo to: ${newLogoPath}`);
    
    // 4. Mettre à jour l'URL du logo dans la base de données
    const relativeLogoPath = '/' + path.relative(process.cwd(), newLogoPath).replace(/\\/g, '/');
    await pool.query(`
      UPDATE brands 
      SET logo_url = $1 
      WHERE id = $2
    `, [relativeLogoPath, brand.id]);
    
    console.log(`✅ Updated brand logo URL to: ${relativeLogoPath}`);
    
    // 5. Vérifier que le logo a bien été mis à jour
    const updatedBrandResult = await pool.query(`
      SELECT id, name, logo_url 
      FROM brands 
      WHERE id = $1
    `, [brand.id]);
    
    const updatedBrand = updatedBrandResult.rows[0];
    console.log(`✅ Brand updated: ${updatedBrand.name} (ID: ${updatedBrand.id}), Logo URL: ${updatedBrand.logo_url}`);
    
    console.log('Logo upload test completed successfully.');
    
  } catch (error) {
    console.error('❌ Error uploading test logo:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

uploadTestLogo(); 