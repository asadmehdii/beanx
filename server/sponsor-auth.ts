import { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import { db } from './db.js';
import { brandPortalCodes, brands } from '../shared/schema.js';
import { eq, and } from 'drizzle-orm';
import { verifyPortalCode, isPortalCodeExpired } from './utils/portal-code.js';

// Augment Express Request to include sponsor session
declare module 'express-session' {
  interface SessionData {
    sponsorId?: number;
    brandId?: number;
    brandName?: string;
    brandSlug?: string;
    brandLogoUrl?: string;
  }
}

// Augment Express Request to include sponsor
declare global {
  namespace Express {
    interface Request {
      sponsor?: {
        id: number;
        brandId: number;
        brandName: string;
        brandSlug: string;
        brandLogoUrl?: string;
      };
    }
  }
}

// Middleware to check if sponsor is authenticated
export const requireSponsorAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Check if sponsor session exists
    if (!req.session.brandId) {
      return res.status(401).json({ error: 'Unauthorized - Sponsor login required' });
    }

    // Get brand info
    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, req.session.brandId)
    });

    if (!brand) {
      // Clear session if brand not found
      req.session.destroy((err) => {
        if (err) console.error('Error destroying invalid sponsor session:', err);
      });
      return res.status(401).json({ error: 'Unauthorized - Invalid brand' });
    }

    // Check if brand is active
    if (brand.active === false) {
      // Log the access attempt
      console.log(`⚠️ Blocked access attempt to archived sponsor portal: brandId=${brand.id}, name=${brand.name}`);
      
      // Clear session for archived brand
      req.session.destroy((err) => {
        if (err) console.error('Error destroying archived sponsor session:', err);
      });
      
      return res.status(403).json({ 
        error: 'Access denied - Brand archived',
        message: 'This sponsor portal is no longer available.'
      });
    }

    // Set sponsor info on request
    req.sponsor = {
      id: req.session.sponsorId!,
      brandId: brand.id,
      brandName: brand.name,
      brandSlug: brand.slug || slugify(brand.name),
      brandLogoUrl: brand.logoUrl || undefined
    };

    next();
  } catch (error) {
    console.error('Error in sponsor authentication middleware:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Helper function to slugify strings
function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

// Authentication function for sponsor login
export async function authenticateSponsor(code: string): Promise<{ success: boolean, brandId?: number, message?: string }> {
  try {
    // Find all active portal codes
    const portalCodes = await db.select().from(brandPortalCodes).where(eq(brandPortalCodes.isActive, true));
    
    // Check each code (we need to verify against the hash)
    for (const portalCode of portalCodes) {
      if (verifyPortalCode(code, portalCode.hash)) {
        // Check if code is expired
        if (portalCode.expiresAt && isPortalCodeExpired(portalCode.expiresAt)) {
          return { success: false, message: 'Access code has expired' };
        }
        
        // Update last used timestamp
        await db.update(brandPortalCodes)
          .set({ lastUsedAt: new Date() })
          .where(eq(brandPortalCodes.id, portalCode.id));
        
        // Return success with brand ID
        return { 
          success: true, 
          brandId: portalCode.brandId
        };
      }
    }
    
    // No matching code found
    return { success: false, message: 'Invalid access code' };
  } catch (error) {
    console.error('Error authenticating sponsor:', error);
    return { success: false, message: 'Authentication error' };
  }
} 