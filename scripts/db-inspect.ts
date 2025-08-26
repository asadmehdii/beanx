#!/usr/bin/env tsx

/**
 * Script d'inspection de la base de données BeanX
 * 
 * Ce script affiche:
 * - La liste des tables et colonnes
 * - Les compteurs clés (videos/published_videos par brand)
 * - Les lignes récentes avec processedUrl/external_url/cleanup_at
 */

import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import { format } from 'date-fns';

// Couleurs pour la console
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  underscore: '\x1b[4m',
  blink: '\x1b[5m',
  reverse: '\x1b[7m',
  hidden: '\x1b[8m',

  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

/**
 * Affiche un titre de section
 */
function printSectionTitle(title: string): void {
  console.log('\n' + colors.bright + colors.cyan + '='.repeat(80) + colors.reset);
  console.log(colors.bright + colors.cyan + ' ' + title + colors.reset);
  console.log(colors.bright + colors.cyan + '='.repeat(80) + colors.reset);
}

/**
 * Affiche un tableau dans la console
 */
function printTable(headers: string[], rows: any[][]): void {
  // Déterminer la largeur maximale de chaque colonne
  const colWidths = headers.map((h, i) => {
    const maxDataWidth = Math.max(...rows.map(row => String(row[i] || '').length));
    return Math.max(h.length, maxDataWidth);
  });

  // Afficher l'en-tête
  console.log(
    colors.bright +
    headers.map((h, i) => h.padEnd(colWidths[i])).join(' | ') +
    colors.reset
  );

  // Afficher la ligne de séparation
  console.log(
    colWidths.map(w => '-'.repeat(w)).join('-+-')
  );

  // Afficher les données
  rows.forEach(row => {
    console.log(
      row.map((cell, i) => String(cell || '').padEnd(colWidths[i])).join(' | ')
    );
  });
}

/**
 * Récupère la liste des tables et leurs colonnes
 */
async function listTablesAndColumns(): Promise<void> {
  printSectionTitle('TABLES ET COLONNES');

  try {
    const result = await db.execute(sql`
      SELECT 
        t.table_name, 
        c.column_name, 
        c.data_type, 
        c.is_nullable,
        c.column_default,
        tc.constraint_type
      FROM 
        information_schema.tables t
      JOIN 
        information_schema.columns c ON t.table_name = c.table_name
      LEFT JOIN 
        information_schema.constraint_column_usage ccu ON c.table_name = ccu.table_name AND c.column_name = ccu.column_name
      LEFT JOIN 
        information_schema.table_constraints tc ON ccu.constraint_name = tc.constraint_name
      WHERE 
        t.table_schema = 'public'
      ORDER BY 
        t.table_name, c.ordinal_position
    `);

    // Organiser les résultats par table
    const tables: { [key: string]: any[] } = {};
    
    result.rows.forEach((row: any) => {
      const tableName = row.table_name;
      if (!tables[tableName]) {
        tables[tableName] = [];
      }
      tables[tableName].push({
        column: row.column_name,
        type: row.data_type,
        nullable: row.is_nullable === 'YES' ? 'NULL' : 'NOT NULL',
        default: row.column_default || '',
        constraint: row.constraint_type || ''
      });
    });

    // Afficher chaque table
    Object.entries(tables).forEach(([tableName, columns]) => {
      console.log(`\n${colors.bright}${colors.green}Table: ${tableName}${colors.reset}`);
      
      const headers = ['Colonne', 'Type', 'Nullable', 'Default', 'Contrainte'];
      const rows = columns.map(col => [
        col.column,
        col.type,
        col.nullable,
        col.default,
        col.constraint
      ]);
      
      printTable(headers, rows);
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des tables:', error);
  }
}

/**
 * Récupère les compteurs clés (videos/published_videos par brand)
 */
async function getKeyCounts(): Promise<void> {
  printSectionTitle('COMPTEURS CLÉS');

  try {
    // Nombre total de vidéos et vidéos publiées
    const totalCounts = await db.execute(sql`
      SELECT 
        (SELECT COUNT(*) FROM videos) AS total_videos,
        (SELECT COUNT(*) FROM published_videos) AS total_published_videos
    `);

    console.log(`${colors.bright}Totaux:${colors.reset}`);
    console.log(`- Vidéos: ${totalCounts.rows[0].total_videos}`);
    console.log(`- Vidéos publiées: ${totalCounts.rows[0].total_published_videos}`);
    console.log();

    // Compteurs par marque
    const brandCounts = await db.execute(sql`
      SELECT 
        b.id,
        b.name,
        COUNT(DISTINCT v.id) AS videos_count,
        COUNT(DISTINCT pv.id) AS published_videos_count,
        SUM(pv.views) AS total_views,
        SUM(pv.earnings) AS total_earnings
      FROM 
        brands b
      LEFT JOIN 
        videos v ON b.id = v.brand_id
      LEFT JOIN 
        published_videos pv ON b.id = pv.brand_id
      GROUP BY 
        b.id, b.name
      ORDER BY 
        b.name
    `);

    console.log(`${colors.bright}Compteurs par marque:${colors.reset}`);
    
    const headers = ['ID', 'Nom', 'Vidéos', 'Publiées', 'Vues', 'Gains'];
    const rows = brandCounts.rows.map((row: any) => [
      row.id,
      row.name,
      row.videos_count,
      row.published_videos_count,
      row.total_views || 0,
      row.total_earnings ? `$${Number(row.total_earnings).toFixed(2)}` : '$0.00'
    ]);
    
    printTable(headers, rows);

    // Vérifier les incohérences
    console.log(`\n${colors.bright}${colors.yellow}Vérification des incohérences:${colors.reset}`);
    
    const inconsistencies = await db.execute(sql`
      SELECT 
        COUNT(*) AS null_brand_videos
      FROM 
        videos 
      WHERE 
        brand_id IS NULL
    `);
    
    console.log(`- Vidéos sans brand_id: ${inconsistencies.rows[0].null_brand_videos}`);
    
    const inconsistentPublishedVideos = await db.execute(sql`
      SELECT 
        COUNT(*) AS count
      FROM 
        published_videos pv
      LEFT JOIN 
        videos v ON pv.video_id = v.id
      WHERE 
        pv.brand_id IS NULL OR pv.brand_id != v.brand_id
    `);
    
    console.log(`- Vidéos publiées avec brand_id incohérent: ${inconsistentPublishedVideos.rows[0].count}`);

  } catch (error) {
    console.error('Erreur lors de la récupération des compteurs:', error);
  }
}

/**
 * Récupère les lignes récentes avec processedUrl/external_url/cleanup_at
 */
async function getRecentVideos(): Promise<void> {
  printSectionTitle('VIDÉOS RÉCENTES');

  try {
    const recentVideos = await db.execute(sql`
      SELECT 
        v.id,
        v.user_id,
        v.brand_id,
        b.name AS brand_name,
        v.status,
        v.processed_url,
        v.external_url,
        v.cleanup_at,
        v.created_at
      FROM 
        videos v
      LEFT JOIN 
        brands b ON v.brand_id = b.id
      ORDER BY 
        v.created_at DESC
      LIMIT 10
    `);

    console.log(`${colors.bright}10 vidéos les plus récentes:${colors.reset}`);
    
    const headers = ['ID', 'User', 'Brand', 'Status', 'ProcessedUrl', 'ExternalUrl', 'CleanupAt', 'CreatedAt'];
    const rows = recentVideos.rows.map((row: any) => [
      row.id,
      row.user_id,
      `${row.brand_id || '-'} ${row.brand_name ? `(${row.brand_name})` : ''}`,
      row.status || '-',
      row.processed_url ? '✓' : '-',
      row.external_url ? '✓' : '-',
      row.cleanup_at ? format(new Date(row.cleanup_at), 'yyyy-MM-dd HH:mm') : '-',
      format(new Date(row.created_at), 'yyyy-MM-dd HH:mm')
    ]);
    
    printTable(headers, rows);

    // Afficher les détails des URLs pour la première vidéo
    if (recentVideos.rows.length > 0) {
      const firstVideo = recentVideos.rows[0];
      console.log(`\n${colors.bright}Détails de la vidéo la plus récente (ID: ${firstVideo.id}):${colors.reset}`);
      console.log(`- ProcessedUrl: ${firstVideo.processed_url || 'Non défini'}`);
      console.log(`- ExternalUrl: ${firstVideo.external_url || 'Non défini'}`);
    }

  } catch (error) {
    console.error('Erreur lors de la récupération des vidéos récentes:', error);
  }
}

/**
 * Fonction principale
 */
async function main(): Promise<void> {
  console.log(colors.bright + colors.green + `
  ____                      __   __   ____  ____     ___                            __  
 | __ )  ___  __ _ _ __   __\\ \\ / /  |  _ \\| __ )   |_ _|_ __  ___ _ __   ___  ___| |_ 
 |  _ \\ / _ \\/ _\` | '_ \\ / _ \\ V /   | | | |  _ \\    | || '_ \\/ __| '_ \\ / _ \\/ __| __|
 | |_) |  __/ (_| | | | | (_) | |    | |_| | |_) |   | || | | \\__ \\ |_) |  __/ (__| |_ 
 |____/ \\___|\\__,_|_| |_|\\___/|_|    |____/|____/   |___|_| |_|___/ .__/ \\___|\\___|\\__|
                                                                  |_|                   
  ` + colors.reset);

  try {
    // Exécuter les fonctions d'inspection
    await listTablesAndColumns();
    await getKeyCounts();
    await getRecentVideos();

  } catch (error) {
    console.error('Erreur lors de l\'exécution du script:', error);
  } finally {
    // Terminer le processus
    process.exit(0);
  }
}

// Exécuter la fonction principale
main(); 