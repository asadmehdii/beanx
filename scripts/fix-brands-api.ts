import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';

interface Brand {
  id: number;
  name: string;
  logoUrl?: string;
  payoutPerMillion?: number;
  bonus?: string;
  tag?: string;
  aiPrompt?: string;
  status?: string;
}

async function fixBrandsApi() {
  try {
    console.log('Correction de l\'API des marques...');
    
    // Créer une fonction temporaire pour récupérer les marques
    async function getBrands(): Promise<Brand[]> {
      const result = await db.execute(sql`
        SELECT id, name, logo_url as "logoUrl", payout_per_million as "payoutPerMillion", 
               bonus, tag, ai_prompt as "aiPrompt", status
        FROM brands
      `);
      
      return (result.rows || []) as Brand[];
    }
    
    // Vérifier si la marque L'Oréal existe
    const brands = await getBrands();
    console.log(`Nombre de marques trouvées: ${brands.length}`);
    
    const loreal = brands.find(b => b.name && b.name.includes('Oréal'));
    
    if (!loreal) {
      console.log('❌ La marque L\'Oréal n\'existe pas. Création...');
      
      // Vérifier si le fichier logo existe
      const logoPath = path.join(process.cwd(), 'public', 'loreal.png');
      if (fs.existsSync(logoPath)) {
        console.log('✅ Le fichier logo existe:', logoPath);
      } else {
        console.log('❌ Le fichier logo n\'existe pas:', logoPath);
      }
      
      // Créer la marque L'Oréal
      await db.execute(sql`
        INSERT INTO brands (name, logo_url, payout_per_million, bonus, tag, ai_prompt, status)
        VALUES ('L''Oréal', '/loreal.png', 220, '+15% bonus for beauty content', 'Premium', 'Analyze beauty content for appropriate product placement and brand visibility.', 'active')
      `);
      
      console.log('✅ Marque L\'Oréal créée avec succès.');
    } else {
      console.log('✅ La marque L\'Oréal existe déjà:', loreal);
      
      // Mettre à jour le logo et le statut
      await db.execute(sql`
        UPDATE brands 
        SET logo_url = '/loreal.png', status = 'active' 
        WHERE id = ${loreal.id}
      `);
      
      console.log('✅ Logo et statut L\'Oréal mis à jour.');
    }
    
    // Créer une route API temporaire pour les marques
    console.log('\nCréation d\'un fichier de route temporaire pour l\'API des marques...');
    
    const apiRoutePath = path.join(process.cwd(), 'server', 'routes', 'brands.ts');
    const apiRouteContent = `
import { Request, Response } from 'express';
import { db } from '../db';
import { sql } from 'drizzle-orm';

// Route pour récupérer toutes les marques
export async function getAllBrands(req: Request, res: Response) {
  try {
    const result = await db.execute(sql\`
      SELECT id, name, logo_url as "logoUrl", payout_per_million as "payoutPerMillion", 
             bonus, tag, ai_prompt as "aiPrompt", status
      FROM brands
    \`);
    
    res.json(result.rows || []);
  } catch (error) {
    console.error('Error fetching brands:', error);
    res.status(500).json({ message: 'Error fetching brands' });
  }
}

// Route pour récupérer une marque par son ID
export async function getBrandById(req: Request, res: Response) {
  try {
    const brandId = parseInt(req.params.id, 10);
    if (isNaN(brandId)) {
      return res.status(400).json({ message: 'Invalid brand ID format' });
    }
    
    const result = await db.execute(sql\`
      SELECT id, name, logo_url as "logoUrl", payout_per_million as "payoutPerMillion", 
             bonus, tag, ai_prompt as "aiPrompt", status
      FROM brands
      WHERE id = \${brandId}
    \`);
    
    if (!result.rows || result.rows.length === 0) {
      return res.status(404).json({ message: 'Brand not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error(\`Error fetching brand \${req.params.id}:\`, error);
    res.status(500).json({ message: 'Error fetching brand' });
  }
}
`;
    
    // Écrire le fichier de route
    fs.writeFileSync(apiRoutePath, apiRouteContent);
    console.log(`✅ Fichier de route créé: ${apiRoutePath}`);
    
    // Mettre à jour le fichier index.ts pour inclure la nouvelle route
    console.log('\nMise à jour du fichier server/index.ts pour inclure la nouvelle route...');
    
    const indexPath = path.join(process.cwd(), 'server', 'index.ts');
    let indexContent = fs.readFileSync(indexPath, 'utf8');
    
    // Vérifier si l'import existe déjà
    if (!indexContent.includes('import { getAllBrands, getBrandById } from')) {
      // Trouver l'endroit où ajouter l'import
      const importPattern = /import .* from ['"].*['"]/g;
      const lastImportMatch = [...indexContent.matchAll(importPattern)].pop();
      
      if (lastImportMatch) {
        const lastImport = lastImportMatch[0];
        const newImport = `${lastImport}\nimport { getAllBrands, getBrandById } from './routes/brands';`;
        indexContent = indexContent.replace(lastImport, newImport);
      }
    }
    
    // Vérifier si les routes existent déjà
    if (!indexContent.includes('app.get(\'/api/brands\', getAllBrands)')) {
      // Trouver l'endroit où ajouter les routes
      const routePattern = /app\.get\(['"]\/api\/brands['"]/;
      const routeMatch = indexContent.match(routePattern);
      
      if (routeMatch) {
        // Remplacer l'ancienne route par la nouvelle
        const oldRouteStart = indexContent.indexOf('app.get(\'/api/brands\'', 0);
        const oldRouteEnd = indexContent.indexOf('});', oldRouteStart) + 3;
        const oldRoute = indexContent.substring(oldRouteStart, oldRouteEnd);
        
        indexContent = indexContent.replace(oldRoute, 'app.get(\'/api/brands\', getAllBrands);');
      }
      
      const routeByIdPattern = /app\.get\(['"]\/api\/brands\/:[^'"]+['"]/;
      const routeByIdMatch = indexContent.match(routeByIdPattern);
      
      if (routeByIdMatch) {
        // Remplacer l'ancienne route par la nouvelle
        const oldRouteStart = indexContent.indexOf('app.get(\'/api/brands/:', 0);
        const oldRouteEnd = indexContent.indexOf('});', oldRouteStart) + 3;
        const oldRoute = indexContent.substring(oldRouteStart, oldRouteEnd);
        
        indexContent = indexContent.replace(oldRoute, 'app.get(\'/api/brands/:id\', getBrandById);');
      }
    }
    
    // Écrire le fichier index.ts mis à jour
    fs.writeFileSync(indexPath, indexContent);
    console.log('✅ Fichier server/index.ts mis à jour avec succès.');
    
    console.log('\nCorrection terminée avec succès. Veuillez redémarrer le serveur pour appliquer les modifications.');
  } catch (error) {
    console.error('Erreur lors de la correction de l\'API des marques:', error);
  } finally {
    process.exit(0);
  }
}

fixBrandsApi(); 