import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { db } from '../db.js';
import { brands } from '../../shared/schema.js';
import { eq, sql } from 'drizzle-orm';
import { isAdminAuthenticated } from '../admin-auth.js';
import { slugify } from '../uploadUtils.js';

const router = express.Router();

// Configuration Multer pour les GIF
const uploadGif = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const uploadDir = path.join(process.cwd(), 'uploads', 'overlays');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
      // Générer un nom de fichier standardisé pour les overlays
      const sponsorName = req.body.sponsorName || 'overlay';
      const timestamp = Date.now();
      const filename = `${slugify(sponsorName)}-overlay-${timestamp}.gif`;
      cb(null, filename);
    }
  }),
  fileFilter: (req, file, cb) => {
    // Accepter uniquement les GIF
    if (file.mimetype === 'image/gif') {
      cb(null, true);
    } else {
      cb(null, false);
    }
  },
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  }
});

// Validation schema
const overlayUploadSchema = z.object({
  sponsorId: z.string().transform(val => parseInt(val, 10)).refine(val => !isNaN(val) && val > 0, 'ID de sponsor invalide'),
});

// Appliquer l'authentification admin à toutes les routes
router.use(isAdminAuthenticated);

/**
 * POST /api/admin/overlays/upload
 * Upload d'un nouveau overlay GIF pour un sponsor
 */
router.post('/upload', uploadGif.single('overlayGif'), async (req, res) => {
  try {
    // Validation des données
    const validatedData = overlayUploadSchema.parse(req.body);
    
    if (!req.file) {
      return res.status(400).json({
        message: 'Aucun fichier GIF fourni'
      });
    }

    // Récupérer le sponsor (brand) pour obtenir son nom
    const [sponsor] = await db.select()
      .from(brands)
      .where(eq(brands.id, validatedData.sponsorId))
      .limit(1);

    if (!sponsor) {
      // Supprimer le fichier uploadé si le sponsor n'existe pas
      fs.unlinkSync(req.file.path);
      return res.status(404).json({
        message: 'Sponsor non trouvé'
      });
    }

    // Construire l'URL de l'overlay
    const overlayUrl = `/uploads/overlays/${req.file.filename}`;

    // Supprimer l'ancien overlay s'il existe
    if (sponsor.overlayGifUrl) {
      const oldOverlayPath = path.join(process.cwd(), sponsor.overlayGifUrl.replace(/^\//, ''));
      if (fs.existsSync(oldOverlayPath)) {
        try {
          fs.unlinkSync(oldOverlayPath);
          console.log(`✅ Ancien overlay supprimé: ${oldOverlayPath}`);
        } catch (error) {
          console.warn(`⚠️ Impossible de supprimer l'ancien overlay: ${error}`);
        }
      }
    }

    // Mettre à jour le sponsor avec la nouvelle URL d'overlay
    await db.update(brands)
      .set({ overlayGifUrl: overlayUrl })
      .where(eq(brands.id, validatedData.sponsorId));

    console.log(`✅ Overlay GIF uploadé pour ${sponsor.name}: ${overlayUrl}`);

    res.json({
      message: 'Overlay GIF uploadé avec succès',
      overlayUrl,
      sponsorId: validatedData.sponsorId,
      filename: req.file.filename
    });

  } catch (error: any) {
    console.error('❌ Erreur upload overlay GIF:', error);

    // Supprimer le fichier uploadé en cas d'erreur
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: 'Données invalides',
        errors: error.errors
      });
    }

    res.status(500).json({
      message: 'Erreur lors de l\'upload de l\'overlay',
      error: error.message
    });
  }
});

/**
 * DELETE /api/admin/overlays/:sponsorId
 * Suppression de l'overlay GIF d'un sponsor
 */
router.delete('/:sponsorId', async (req, res) => {
  try {
    const sponsorId = parseInt(req.params.sponsorId, 10);

    if (isNaN(sponsorId) || sponsorId <= 0) {
      return res.status(400).json({
        message: 'ID de sponsor invalide'
      });
    }

    // Récupérer le sponsor
    const [sponsor] = await db.select()
      .from(brands)
      .where(eq(brands.id, sponsorId))
      .limit(1);

    if (!sponsor) {
      return res.status(404).json({
        message: 'Sponsor non trouvé'
      });
    }

    if (!sponsor.overlayGifUrl) {
      return res.status(400).json({
        message: 'Ce sponsor n\'a pas d\'overlay à supprimer'
      });
    }

    // Supprimer le fichier overlay
    const overlayPath = path.join(process.cwd(), sponsor.overlayGifUrl.replace(/^\//, ''));
    if (fs.existsSync(overlayPath)) {
      try {
        fs.unlinkSync(overlayPath);
        console.log(`✅ Fichier overlay supprimé: ${overlayPath}`);
      } catch (error) {
        console.warn(`⚠️ Impossible de supprimer le fichier overlay: ${error}`);
      }
    }

    // Mettre à jour le sponsor pour retirer l'overlay
    await db.update(brands)
      .set({ overlayGifUrl: null })
      .where(eq(brands.id, sponsorId));

    console.log(`✅ Overlay GIF supprimé pour ${sponsor.name}`);

    res.json({
      message: 'Overlay GIF supprimé avec succès',
      sponsorId
    });

  } catch (error: any) {
    console.error('❌ Erreur suppression overlay GIF:', error);
    res.status(500).json({
      message: 'Erreur lors de la suppression de l\'overlay',
      error: error.message
    });
  }
});

/**
 * GET /api/admin/overlays
 * Liste tous les overlays avec leurs sponsors associés
 */
router.get('/', async (req, res) => {
  try {
    const sponsorsWithOverlays = await db.select()
      .from(brands)
      .where(sql`overlay_gif_url IS NOT NULL`);
    
    res.json({
      overlays: sponsorsWithOverlays.map((sponsor: any) => ({
        id: sponsor.id,
        sponsorName: sponsor.name,
        overlayGifUrl: sponsor.overlayGifUrl,
        active: sponsor.active,
        createdAt: sponsor.createdAt
      })),
      total: sponsorsWithOverlays.length
    });

  } catch (error: any) {
    console.error('❌ Erreur récupération overlays:', error);
    res.status(500).json({
      message: 'Erreur lors de la récupération des overlays',
      error: error.message
    });
  }
});

export default router; 