import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

// Configure Neon to use WebSocket
neonConfig.webSocketConstructor = ws;

// Fonction pour convertir un texte en slug
function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD') // Normalize accented characters
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
    .replace(/[^\w\s-]/g, '') // Remove special chars
    .replace(/\s+/g, '') // Remove spaces
    .replace(/-+/g, '') // Remove multiple hyphens
    .trim();
}

// Fonction pour générer un nom de fichier standardisé pour un logo
function generateStandardLogoFilename(brandName, extension) {
  const brandSlug = slugify(brandName);
  return `${brandSlug}logo${extension}`;
}

async function standardizeLogos() {
  if (!process.env.DATABASE_URL) {
    console.error('⚠️ DATABASE_URL not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Connecting to database...');
    
    // 1. Récupérer tous les sponsors
    console.log('Fetching all brands from the database...');
    const brandsResult = await pool.query(`
      SELECT id, name, logo_url 
      FROM brands
    `);
    
    if (brandsResult.rows.length === 0) {
      console.error('❌ No brands found in the database');
      process.exit(1);
    }
    
    console.log(`Found ${brandsResult.rows.length} brands in the database`);
    
    // 2. Créer le dossier uploads/logos s'il n'existe pas
    const logosDir = path.join(process.cwd(), 'uploads', 'logos');
    if (!fs.existsSync(logosDir)) {
      fs.mkdirSync(logosDir, { recursive: true });
      console.log(`✅ Created logos directory: ${logosDir}`);
    }
    
    // 3. Pour chaque sponsor, standardiser le logo
    for (const brand of brandsResult.rows) {
      console.log(`\nProcessing brand: ${brand.name} (ID: ${brand.id})`);
      
      // Ignorer les logos externes
      if (brand.logo_url && brand.logo_url.startsWith('http')) {
        console.log(`⏩ Skipping external logo: ${brand.logo_url}`);
        continue;
      }
      
      // Vérifier si le logo existe
      let logoPath;
      if (brand.logo_url) {
        // Essayer d'abord dans /uploads/logos/
        const logoFilename = path.basename(brand.logo_url);
        const uploadsLogoPath = path.join(process.cwd(), 'uploads', 'logos', logoFilename);
        
        // Ensuite dans /public/
        const publicLogoPath = path.join(process.cwd(), 'public', brand.logo_url.replace(/^\//, ''));
        
        if (fs.existsSync(uploadsLogoPath)) {
          logoPath = uploadsLogoPath;
          console.log(`✅ Found logo in uploads/logos: ${logoPath}`);
        } else if (fs.existsSync(publicLogoPath)) {
          logoPath = publicLogoPath;
          console.log(`✅ Found logo in public: ${logoPath}`);
        } else {
          console.log(`❌ Logo not found: ${brand.logo_url}`);
          continue;
        }
      } else {
        console.log(`❌ No logo URL for brand: ${brand.name}`);
        continue;
      }
      
      // Générer le nouveau nom de fichier standardisé
      const extension = path.extname(logoPath);
      const standardizedFilename = generateStandardLogoFilename(brand.name, extension);
      const standardizedPath = path.join(logosDir, standardizedFilename);
      
      // Copier le logo vers le nouveau chemin standardisé
      try {
        fs.copyFileSync(logoPath, standardizedPath);
        console.log(`✅ Copied logo to standardized path: ${standardizedPath}`);
        
        // Mettre à jour l'URL du logo dans la base de données
        const relativeLogoPath = `/uploads/logos/${standardizedFilename}`;
        await pool.query(`
          UPDATE brands 
          SET logo_url = $1 
          WHERE id = $2
        `, [relativeLogoPath, brand.id]);
        
        console.log(`✅ Updated brand logo URL to: ${relativeLogoPath}`);
      } catch (error) {
        console.error(`❌ Error copying logo for brand ${brand.name}:`, error);
      }
    }
    
    console.log('\nLogo standardization completed successfully.');
    
  } catch (error) {
    console.error('❌ Error standardizing logos:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

standardizeLogos(); 