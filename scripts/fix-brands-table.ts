import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function fixBrandsTable() {
  try {
    console.log('Vérification et correction de la table brands...');
    
    // Vérifier si la table brands existe
    const tableExists = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.tables 
        WHERE table_name = 'brands'
      );
    `);
    
    if (!tableExists.rows?.[0]?.exists) {
      console.log('❌ La table brands n\'existe pas dans la base de données!');
      return;
    }
    
    console.log('✅ La table brands existe dans la base de données.');
    
    // Liste des colonnes à vérifier et à ajouter si nécessaire
    const columnsToCheck = [
      { name: 'ai_prompt', type: 'TEXT', default: null },
      { name: 'status', type: 'TEXT', default: "'active'" }
    ];
    
    // Vérifier et ajouter chaque colonne
    for (const column of columnsToCheck) {
      const columnExists = await db.execute(sql`
        SELECT EXISTS (
          SELECT 1 
          FROM information_schema.columns 
          WHERE table_name = 'brands' AND column_name = ${column.name}
        );
      `);
      
      if (!columnExists.rows?.[0]?.exists) {
        console.log(`Ajout de la colonne ${column.name} à la table brands...`);
        
        const defaultValue = column.default ? `DEFAULT ${column.default}` : '';
        await db.execute(sql.raw(`ALTER TABLE "brands" ADD COLUMN IF NOT EXISTS "${column.name}" ${column.type} ${defaultValue}`));
        
        console.log(`✅ Colonne ${column.name} ajoutée avec succès.`);
      } else {
        console.log(`✅ La colonne ${column.name} existe déjà dans la table brands.`);
      }
    }
    
    // Afficher la structure actuelle de la table brands
    const columnsResult = await db.execute(sql`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'brands'
      ORDER BY ordinal_position
    `);
    
    console.log('\nStructure actuelle de la table brands:');
    columnsResult.rows?.forEach(row => {
      console.log(`- ${row.column_name} (${row.data_type}, ${row.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    console.log('\nMise à jour terminée avec succès.');
  } catch (error) {
    console.error('Erreur lors de la correction de la table brands:', error);
  } finally {
    process.exit(0);
  }
}

fixBrandsTable(); 