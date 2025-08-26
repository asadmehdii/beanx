import { db } from '../server/db';
import { brands } from '../shared/schema';
import { eq, sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';

async function fixLorealLogo() {
  try {
    console.log('Vérification et correction du logo L\'Oréal...');
    
    // Vérifier si la marque L'Oréal existe avec une requête SQL brute pour éviter les problèmes de schéma
    const lorealBrands = await db.execute(sql`
      SELECT id, name, logo_url, payout_per_million, bonus, tag, status, ai_prompt 
      FROM brands 
      WHERE name LIKE '%Oréal%'
    `);
    
    if (!lorealBrands.rows || lorealBrands.rows.length === 0) {
      console.log('❌ La marque L\'Oréal n\'existe pas dans la base de données.');
      
      // Vérifier si le fichier logo existe
      const logoPath = path.join(process.cwd(), 'public', 'loreal.png');
      if (fs.existsSync(logoPath)) {
        console.log('✅ Le fichier logo existe:', logoPath);
      } else {
        console.log('❌ Le fichier logo n\'existe pas:', logoPath);
      }
      
      // Créer la marque L'Oréal avec une requête SQL brute
      const result = await db.execute(sql`
        INSERT INTO brands (name, logo_url, payout_per_million, bonus, tag, ai_prompt, status)
        VALUES ('L''Oréal', '/loreal.png', 220, '+15% bonus for beauty content', 'Premium', 'Analyze beauty content for appropriate product placement and brand visibility.', 'active')
        RETURNING id, name, logo_url
      `);
      
      console.log('✅ Marque L\'Oréal créée avec succès:', result.rows?.[0]);
    } else {
      const lorealBrand = lorealBrands.rows[0];
      console.log('✅ La marque L\'Oréal existe dans la base de données:', lorealBrand);
      
      // Mettre à jour le logo avec une requête SQL brute
      await db.execute(sql`
        UPDATE brands 
        SET logo_url = '/loreal.png', status = 'active' 
        WHERE id = ${lorealBrand.id}
      `);
      
      console.log('✅ Logo L\'Oréal mis à jour avec succès.');
    }
    
    // Lister toutes les marques disponibles
    const allBrands = await db.execute(sql`
      SELECT id, name, logo_url, payout_per_million, bonus, tag, status, ai_prompt 
      FROM brands
      ORDER BY id
    `);
    
    console.log('\nListe des marques disponibles:');
    allBrands.rows?.forEach(brand => {
      console.log(`- ${brand.name} (ID: ${brand.id}, Logo: ${brand.logo_url}, Status: ${brand.status || 'non défini'})`);
    });
    
    console.log('\nCorrection terminée avec succès.');
  } catch (error) {
    console.error('Erreur lors de la correction du logo L\'Oréal:', error);
  } finally {
    process.exit(0);
  }
}

fixLorealLogo(); 