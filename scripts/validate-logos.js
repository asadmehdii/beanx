import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

async function validateLogos() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Connecting to database...');
    
    // Récupérer toutes les marques
    console.log('Fetching all brands from the database...');
    const brandsResult = await pool.query(`
      SELECT id, name, logo_url 
      FROM brands 
      ORDER BY id
    `);
    
    if (brandsResult.rows.length === 0) {
      console.error('❌ No brands found in the database');
      process.exit(1);
    }
    
    console.log(`✅ Found ${brandsResult.rows.length} brands in the database`);
    
    // Vérifier chaque logo
    for (const brand of brandsResult.rows) {
      console.log(`\n🔍 Checking logo for brand: ${brand.name} (ID: ${brand.id})`);
      
      if (!brand.logo_url) {
        console.warn(`⚠️ Brand ${brand.name} has no logo URL`);
        continue;
      }
      
      console.log(`Logo URL: ${brand.logo_url}`);
      
      // Vérifier si c'est une URL externe
      if (brand.logo_url.startsWith('http')) {
        console.log(`✅ External URL: ${brand.logo_url}`);
        continue;
      }
      
      // Vérifier si le fichier existe
      const logoPath = path.join(process.cwd(), brand.logo_url.replace(/^\//, ''));
      if (fs.existsSync(logoPath)) {
        console.log(`✅ Logo file exists: ${logoPath}`);
        
        // Vérifier la taille du fichier
        const stats = fs.statSync(logoPath);
        if (stats.size === 0) {
          console.error(`❌ Logo file is empty: ${logoPath}`);
        } else {
          console.log(`✅ Logo file size: ${stats.size} bytes`);
        }
      } else {
        console.error(`❌ Logo file does not exist: ${logoPath}`);
        
        // Vérifier si le logo existe dans le dossier standardisé
        const brandNameSlug = brand.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^\w\s-]/g, '')
          .replace(/\s+/g, '')
          .replace(/-+/g, '')
          .trim();
        
        const standardizedPath = path.join(process.cwd(), 'uploads', 'logos', `${brandNameSlug}logo.png`);
        if (fs.existsSync(standardizedPath)) {
          console.log(`✅ Logo file exists at standardized path: ${standardizedPath}`);
          
          // Mettre à jour l'URL du logo dans la base de données
          const relativeLogoPath = `/uploads/logos/${brandNameSlug}logo.png`;
          await pool.query(`
            UPDATE brands 
            SET logo_url = $1 
            WHERE id = $2
          `, [relativeLogoPath, brand.id]);
          
          console.log(`✅ Updated brand logo URL to: ${relativeLogoPath}`);
        } else {
          console.error(`❌ Logo file does not exist at standardized path: ${standardizedPath}`);
        }
      }
    }
    
    console.log('\nLogo validation completed.');
    
  } catch (error) {
    console.error('❌ Error validating logos:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

validateLogos(); 