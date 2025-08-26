import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import * as schema from '../shared/schema';

async function checkSchema() {
  try {
    console.log('Vérification du schéma de la base de données...');
    
    // Récupérer toutes les tables définies dans le schéma
    const tables = Object.entries(schema)
      .filter(([_, value]) => value && typeof value === 'object' && 'name' in value)
      .map(([name, table]) => ({ name, table: table as any }));
    
    console.log(`Nombre de tables définies dans le schéma: ${tables.length}`);
    
    // Vérifier chaque table
    for (const { name, table } of tables) {
      const tableName = table.name;
      if (!tableName) continue;
      
      console.log(`\nVérification de la table: ${name}`);
      
      // Vérifier si la table existe
      const tableExists = await db.execute(sql`
        SELECT EXISTS (
          SELECT 1 
          FROM information_schema.tables 
          WHERE table_name = ${tableName}
        );
      `);
      
      if (!tableExists.rows?.[0]?.exists) {
        console.log(`❌ La table ${tableName} n'existe pas dans la base de données!`);
        continue;
      }
      
      console.log(`✅ La table ${tableName} existe dans la base de données.`);
      
      // Récupérer les colonnes de la table dans la base de données
      const columnsResult = await db.execute(sql`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = ${tableName}
      `);
      
      const dbColumns = columnsResult.rows?.map(row => ({
        name: row.column_name as string,
        type: row.data_type as string,
        nullable: (row.is_nullable as string) === 'YES'
      })) || [];
      
      console.log(`Colonnes dans la base de données (${dbColumns.length}):`, 
        dbColumns.map(c => c.name).join(', '));
      
      // Récupérer les colonnes définies dans le schéma
      const schemaColumns = Object.entries(table.columns || {})
        .filter(([key]) => !key.startsWith('$'))
        .map(([key]) => key);
      
      console.log(`Colonnes dans le schéma (${schemaColumns.length}):`, 
        schemaColumns.join(', '));
      
      // Vérifier les colonnes manquantes dans la base de données
      const missingColumns = schemaColumns.filter(
        col => !dbColumns.some(dbCol => dbCol.name === col)
      );
      
      if (missingColumns.length > 0) {
        console.log(`❌ Colonnes manquantes dans la base de données: ${missingColumns.join(', ')}`);
      } else {
        console.log('✅ Toutes les colonnes du schéma existent dans la base de données.');
      }
      
      // Vérifier les colonnes supplémentaires dans la base de données
      const extraColumns = dbColumns
        .filter(dbCol => !schemaColumns.includes(dbCol.name))
        .map(dbCol => dbCol.name);
      
      if (extraColumns.length > 0) {
        console.log(`⚠️ Colonnes supplémentaires dans la base de données: ${extraColumns.join(', ')}`);
      }
    }
    
    console.log('\nVérification du schéma terminée.');
  } catch (error) {
    console.error('Erreur lors de la vérification du schéma:', error);
  } finally {
    process.exit(0);
  }
}

checkSchema(); 