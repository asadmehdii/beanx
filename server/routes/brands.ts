
import { Request, Response } from 'express';
import { db } from '../db.js';
import { sql } from 'drizzle-orm';

// Route pour récupérer toutes les marques
export async function getAllBrands(req: Request, res: Response) {
  try {
    const includeArchived = req.query.includeArchived === '1' || req.query.includeArchived === 'true';
    const activeOnly = req.query.activeOnly !== '0' && req.query.activeOnly !== 'false';
    
    // Par défaut, on ne retourne que les sponsors actifs, sauf si includeArchived est spécifié
    const whereClause = (!includeArchived && activeOnly) ? 'WHERE active = true' : '';
    
    const result = await db.execute(sql`
      SELECT id, name, logo_url as "logoUrl", overlay_gif_url as "overlayGifUrl", 
             payout_per_million as "payoutPerMillion", bonus, tag, ai_prompt as "aiPrompt", 
             active, status, created_at as "createdAt",
             criteria_line1 as "criteriaLine1", criteria_line2 as "criteriaLine2", 
             criteria_line3 as "criteriaLine3"
      FROM brands
      ${sql.raw(whereClause)}
      ORDER BY name ASC
    `);
    
    console.log(`📊 Fetching brands: includeArchived=${includeArchived}, activeOnly=${activeOnly}, returning ${result.rows?.length || 0} brands`);
    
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
    
    const result = await db.execute(sql`
      SELECT id, name, logo_url as "logoUrl", overlay_gif_url as "overlayGifUrl",
             payout_per_million as "payoutPerMillion", bonus, tag, ai_prompt as "aiPrompt", 
             active, status, created_at as "createdAt",
             criteria_line1 as "criteriaLine1", criteria_line2 as "criteriaLine2", 
             criteria_line3 as "criteriaLine3"
      FROM brands
      WHERE id = ${brandId}
    `);
    
    if (!result.rows || result.rows.length === 0) {
      return res.status(404).json({ message: 'Brand not found' });
    }
    
    // Si l'utilisateur n'est pas admin et que le sponsor est archivé, renvoyer 404
    const isAdmin = req.path.includes('/admin/') || req.originalUrl.includes('/admin/');
    const brand = result.rows[0];
    
    if (!isAdmin && brand.active === false) {
      return res.status(404).json({ message: 'Brand not found' });
    }
    
    res.json(brand);
  } catch (error) {
    console.error(`Error fetching brand ${req.params.id}:`, error);
    res.status(500).json({ message: 'Error fetching brand' });
  }
}
