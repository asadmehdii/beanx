import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';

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

// Fonction pour vérifier si une image est valide avec ffprobe
function validateImage(imagePath) {
  try {
    console.log(`🔍 Validating image: ${imagePath}`);
    
    if (!fs.existsSync(imagePath)) {
      console.error(`❌ File does not exist: ${imagePath}`);
      return false;
    }
    
    const stats = fs.statSync(imagePath);
    if (stats.size === 0) {
      console.error(`❌ File is empty: ${imagePath}`);
      return false;
    }
    
    // Utiliser ffprobe pour vérifier l'image
    try {
      const result = execSync(`ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of json "${imagePath}" 2>&1`).toString();
      const info = JSON.parse(result);
      
      if (info.streams && info.streams.length > 0) {
        const { width, height } = info.streams[0];
        console.log(`✅ Valid image: ${imagePath} (${width}x${height})`);
        return true;
      } else {
        console.error(`❌ Invalid image format: ${imagePath}`);
        return false;
      }
    } catch (error) {
      console.error(`❌ Error validating image: ${error.message}`);
      return false;
    }
  } catch (error) {
    console.error(`❌ Error checking image: ${error.message}`);
    return false;
  }
}

// Fonction pour créer une image de secours si nécessaire
function createFallbackLogo(brandName, outputPath) {
  try {
    console.log(`🎨 Creating fallback logo for ${brandName}...`);
    
    // Utiliser le logo par défaut comme base
    const defaultLogo = path.join(process.cwd(), 'public', 'beanx-logo.png');
    
    if (!fs.existsSync(defaultLogo)) {
      console.error(`❌ Default logo not found: ${defaultLogo}`);
      return false;
    }
    
    // Copier le logo par défaut
    fs.copyFileSync(defaultLogo, outputPath);
    console.log(`✅ Created fallback logo: ${outputPath}`);
    return true;
  } catch (error) {
    console.error(`❌ Error creating fallback logo: ${error.message}`);
    return false;
  }
}

async function fixLogoPaths() {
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
    
    // 3. Pour chaque sponsor, vérifier et réparer le logo
    for (const brand of brandsResult.rows) {
      console.log(`\n📝 Processing brand: ${brand.name} (ID: ${brand.id})`);
      
      // Ignorer les logos externes
      if (brand.logo_url && brand.logo_url.startsWith('http')) {
        console.log(`⏩ Skipping external logo: ${brand.logo_url}`);
        continue;
      }
      
      // Générer le nom de fichier standardisé
      const ext = '.png'; // Extension par défaut
      const standardizedFilename = generateStandardLogoFilename(brand.name, ext);
      const standardizedPath = path.join(logosDir, standardizedFilename);
      const relativeLogoPath = `/uploads/logos/${standardizedFilename}`;
      
      // Vérifier si le logo existe à l'emplacement actuel
      let currentLogoPath = null;
      if (brand.logo_url) {
        currentLogoPath = path.join(process.cwd(), brand.logo_url.replace(/^\/+/, ''));
        console.log(`🔍 Checking current logo: ${currentLogoPath}`);
        
        if (fs.existsSync(currentLogoPath)) {
          console.log(`✅ Current logo exists: ${currentLogoPath}`);
          
          // Vérifier si le logo est valide
          if (validateImage(currentLogoPath)) {
            // Si le chemin n'est pas standardisé, copier vers le chemin standardisé
            if (currentLogoPath !== standardizedPath) {
              console.log(`🔄 Copying logo to standardized path: ${standardizedPath}`);
              fs.copyFileSync(currentLogoPath, standardizedPath);
            }
          } else {
            console.log(`⚠️ Current logo is invalid, creating fallback`);
            createFallbackLogo(brand.name, standardizedPath);
          }
        } else {
          console.log(`❌ Current logo does not exist: ${currentLogoPath}`);
          console.log(`🔄 Creating fallback logo`);
          createFallbackLogo(brand.name, standardizedPath);
        }
      } else {
        console.log(`⚠️ No logo URL for brand: ${brand.name}`);
        console.log(`🔄 Creating fallback logo`);
        createFallbackLogo(brand.name, standardizedPath);
      }
      
      // Mettre à jour l'URL du logo dans la base de données
      await pool.query(`
        UPDATE brands 
        SET logo_url = $1 
        WHERE id = $2
      `, [relativeLogoPath, brand.id]);
      
      console.log(`✅ Updated brand logo URL to: ${relativeLogoPath}`);
    }
    
    console.log('\nLogo path fixing completed successfully.');
    
  } catch (error) {
    console.error('❌ Error fixing logo paths:', error);
  } finally {
    await pool.end();
    console.log('Database connection closed');
  }
}

fixLogoPaths(); 