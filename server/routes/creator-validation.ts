import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { CreatorValidationService } from '../creatorValidation/service.js';
import { isAdmin } from '../admin-auth.js';
import { isAuthenticated } from '../auth.js';
import { IStorage } from '../storage.js';

export function createCreatorValidationRoutes(storage: IStorage): Router {
  const router = Router();
  const creatorValidationService = new CreatorValidationService(storage);

  // Route pour récupérer les données sociales d'un utilisateur
  router.get('/social-data', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const socialData = await creatorValidationService.fetchAndStoreSocialData(userId);
      res.json({ success: true, socialData });
    } catch (error) {
      console.error('Error fetching social data:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch social data' });
    }
  });

  // Route pour récupérer le statut de validation d'un utilisateur
  router.get('/status', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const validationStatus = await creatorValidationService.getUserValidationStatus(userId);
      res.json({ success: true, validationStatus });
    } catch (error) {
      console.error('Error fetching validation status:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch validation status' });
    }
  });

  // Route pour récupérer les créateurs en attente de validation
  router.get('/pending', isAdmin, async (req: Request, res: Response) => {
    try {
      const pendingCreators = await creatorValidationService.getPendingCreators();
      res.json({ success: true, pendingCreators });
    } catch (error) {
      console.error('Error fetching pending creators:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch pending creators' });
    }
  });

  // Route pour approuver un créateur
  router.post('/approve', isAdmin, async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        userId: z.number(),
        category: z.string()
      });

      const { userId, category } = schema.parse(req.body);
      const adminId = req.adminUser!.id;

      await creatorValidationService.approveCreator(userId, category, adminId);
      res.json({ success: true, message: 'Creator approved successfully' });
    } catch (error) {
      console.error('Error approving creator:', error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ success: false, message: 'Invalid request data', errors: error.errors });
      }
      res.status(500).json({ success: false, message: 'Failed to approve creator' });
    }
  });

  // Route pour rejeter un créateur
  router.post('/reject', isAdmin, async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        userId: z.number(),
        reason: z.string()
      });

      const { userId, reason } = schema.parse(req.body);
      const adminId = req.adminUser!.id;

      await creatorValidationService.rejectCreator(userId, reason, adminId);
      res.json({ success: true, message: 'Creator rejected successfully' });
    } catch (error) {
      console.error('Error rejecting creator:', error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ success: false, message: 'Invalid request data', errors: error.errors });
      }
      res.status(500).json({ success: false, message: 'Failed to reject creator' });
    }
  });

  // Route pour récupérer les catégories de créateurs
  router.get('/categories', async (req: Request, res: Response) => {
    try {
      const categories = await creatorValidationService.getCreatorCategories();
      res.json({ success: true, categories });
    } catch (error) {
      console.error('Error fetching creator categories:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch creator categories' });
    }
  });

  // Route pour ajouter une nouvelle catégorie de créateurs
  router.post('/categories', isAdmin, async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        name: z.string(),
        description: z.string().optional()
      });

      const { name, description = '' } = schema.parse(req.body);
      const category = await creatorValidationService.addCreatorCategory(name, description);
      res.json({ success: true, category });
    } catch (error) {
      console.error('Error adding creator category:', error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ success: false, message: 'Invalid request data', errors: error.errors });
      }
      res.status(500).json({ success: false, message: 'Failed to add creator category' });
    }
  });

  return router;
} 