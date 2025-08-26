import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function addMissingColumns() {
  try {
    console.log('Vérification et ajout des colonnes manquantes à la table brands...');
    
    // Vérifier si la colonne status existe
    const statusExists = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'brands' AND column_name = 'status'
      );
    `);
    
    if (!statusExists.rows[0]?.exists) {
      console.log('Ajout de la colonne status à la table brands...');
      await db.execute(sql`ALTER TABLE "brands" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'active';`);
      console.log('Colonne status ajoutée avec succès.');
    } else {
      console.log('La colonne status existe déjà dans la table brands.');
    }
    
    console.log('Migration terminée avec succès.');
  } catch (error) {
    console.error('Erreur lors de la migration:', error);
  } finally {
    process.exit(0);
  }
}

addMissingColumns(); 