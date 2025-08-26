import { db } from "../server/db";
import { sql } from "drizzle-orm";
import * as fs from "fs";
import * as path from "path";

async function main() {
  console.log("🚀 Applying brand criteria migration...");

  try {
    // Lire le fichier de migration SQL
    const migrationPath = path.join(process.cwd(), "migrations", "add-brand-criteria.sql");
    const migrationSql = fs.readFileSync(migrationPath, "utf-8");

    // Exécuter la migration
    console.log("📝 Exécution de la migration SQL...");
    await db.execute(sql.raw(migrationSql));
    
    // Vérifier que toutes les marques ont bien des critères
    const result = await db.execute(sql`
      SELECT COUNT(*) as count FROM brands 
      WHERE criteria_line1 IS NULL OR criteria_line2 IS NULL OR criteria_line3 IS NULL
    `);
    
    const nullCount = parseInt((result as any).rows?.[0]?.count || '0', 10);
    
    if (nullCount > 0) {
      console.warn(`⚠️ Attention: ${nullCount} marques ont encore des valeurs NULL pour les critères`);
    } else {
      console.log("✅ Migration réussie: toutes les marques ont des critères renseignés");
    }
    
    // Afficher quelques exemples pour vérification
    const samplesResult = await db.execute(sql`
      SELECT id, name, criteria_line1, criteria_line2, criteria_line3 
      FROM brands 
      ORDER BY id 
      LIMIT 3
    `);
    
    console.log("📊 Exemples de marques avec leurs critères:");
    console.table((samplesResult as any).rows || []);
    
    console.log("✅ Migration terminée avec succès");
  } catch (error) {
    console.error("❌ Erreur lors de l'application de la migration:", error);
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Erreur non gérée:", error);
    process.exit(1);
  }); 