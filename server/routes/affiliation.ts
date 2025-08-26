import { Router, Request, Response } from 'express';
import { AffiliationService } from '../affiliation/service.js';
import { isAuthenticated } from '../auth.js';
import { isAdminAuthenticated } from '../admin-auth.js';
import { z } from 'zod';
import { db } from '../db.js';
import { sql } from 'drizzle-orm';

const router = Router();

// Get affiliation stats for the current user
router.get('/stats', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const stats = await AffiliationService.getAffiliationStats(userId);
    res.json(stats);
  } catch (error) {
    console.error('Error fetching affiliation stats:', error);
    res.status(500).json({ error: 'Failed to fetch affiliation stats' });
  }
});

// Get or generate referral code for the current user
router.get('/referral-code', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const referralCode = await AffiliationService.generateReferralCode(userId);
    res.json({ referralCode });
  } catch (error) {
    console.error('Error getting/generating referral code:', error);
    res.status(500).json({ error: 'Failed to get/generate referral code' });
  }
});

// Get referral link for the current user
router.get('/referral-link', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    // The base URL either comes from a configuration or the request
    const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
    const referralLink = await AffiliationService.getReferralLink(userId, baseUrl);
    res.json({ referralLink });
  } catch (error) {
    console.error('Error getting referral link:', error);
    res.status(500).json({ error: 'Failed to get referral link' });
  }
});

// Register a referral for a new user
router.post('/register-referral', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      userId: z.number().int('User ID must be an integer'),
      referralCode: z.string().min(3, 'Referral code is required')
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { userId, referralCode } = result.data;

    // This is typically called during user registration when a referral code is provided
    const success = await AffiliationService.registerReferral(userId, referralCode);
    
    if (success) {
      res.json({ success: true, message: 'Referral registered successfully' });
    } else {
      res.status(400).json({ error: 'Invalid referral code or user already referred' });
    }
  } catch (error) {
    console.error('Error registering referral:', error);
    res.status(500).json({ error: 'Failed to register referral' });
  }
});

// --- Admin Routes ---

// Get top affiliates (admin only)
router.get('/admin/top-affiliates', isAdminAuthenticated, async (req: Request, res: Response) => {
  try {
    // In a real implementation, this would query the top-performing affiliates
    // For now, we'll return a placeholder response
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;

    // Get top affiliates by earnings, referrals, etc.
    const topAffiliates = await db.execute(sql`
      SELECT 
        u.id, 
        u.username, 
        u.email, 
        u.display_name, 
        a.total_earnings, 
        a.total_referrals,
        a.active_referrals
      FROM affiliation_stats a
      JOIN users u ON a.user_id = u.id
      ORDER BY a.total_earnings DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    res.json(topAffiliates.rows);
  } catch (error) {
    console.error('Error fetching top affiliates:', error);
    res.status(500).json({ error: 'Failed to fetch top affiliates' });
  }
});

// Get affiliation details for a specific user (admin only)
router.get('/admin/user/:userId', isAdminAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.userId);
    const stats = await AffiliationService.getAffiliationStats(userId);
    res.json(stats);
  } catch (error) {
    console.error('Error fetching user affiliation details:', error);
    res.status(500).json({ error: 'Failed to fetch user affiliation details' });
  }
});

export default router;