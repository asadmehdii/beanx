import { db } from '../server/db';
import { brands } from '../shared/schema';
import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { storage } from '../server/storage';

async function debugBrandsApi() {
  try {
    console.log('Débogage de l\'API des marques...');
    
    // Vérifier la structure de la table brands
    console.log('\n1. Structure de la table brands:');
    const tableInfo = await db.execute(sql`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'brands'
    `);
    
    console.log('Colonnes de la table brands:');
    tableInfo.rows?.forEach(col => {
      console.log(`- ${col.column_name}: ${col.data_type}`);
    });
    
    // Lister toutes les marques
    console.log('\n2. Liste des marques dans la base de données:');
    const allBrands = await db.execute(sql`
      SELECT * FROM brands
    `);
    
    console.log(`Nombre de marques: ${allBrands.rows?.length || 0}`);
    allBrands.rows?.forEach(brand => {
      console.log(`- ID: ${brand.id}, Nom: ${brand.name}, Logo: ${brand.logo_url}, Status: ${brand.status || 'non défini'}`);
    });
    
    // Vérifier spécifiquement la marque L'Oréal
    console.log('\n3. Vérification de la marque L\'Oréal:');
    const lorealBrand = await db.execute(sql`
      SELECT * FROM brands WHERE name LIKE '%Oréal%'
    `);
    
    if (lorealBrand.rows?.length) {
      console.log('Marque L\'Oréal trouvée:');
      console.log(lorealBrand.rows[0]);
      
      // Vérifier si le fichier logo existe
      const logoUrl = lorealBrand.rows[0].logo_url as string;
      const logoPath = path.join(process.cwd(), 'public', logoUrl.replace(/^\//, ''));
      
      console.log(`Chemin du logo: ${logoPath}`);
      if (fs.existsSync(logoPath)) {
        console.log('✅ Le fichier logo existe.');
      } else {
        console.log('❌ Le fichier logo n\'existe pas!');
      }
    } else {
      console.log('❌ La marque L\'Oréal n\'a pas été trouvée dans la base de données.');
    }
    
    // Tester la fonction getBrands du storage
    console.log('\n4. Test de la fonction storage.getBrands():');
    try {
      const storageBrands = await storage.getBrands();
      console.log(`Nombre de marques retournées: ${storageBrands.length}`);
      console.log('Première marque:', storageBrands[0]);
    } catch (error) {
      console.error('Erreur lors de l\'appel à storage.getBrands():', error);
    }
    
    console.log('\nDébogage terminé.');
  } catch (error) {
    console.error('Erreur lors du débogage:', error);
  } finally {
    process.exit(0);
  }
}

debugBrandsApi(); 