import { Router, Request, Response } from 'express';
import { botService } from '../botService.js';
import { isAdminAuthenticated, hasAdminRole } from '../admin-auth.js';
import { z } from 'zod';

const router = Router();

// Get bot status (admin only)
router.get('/status', isAdminAuthenticated, async (req: Request, res: Response) => {
  try {
    const status = await botService.getStatus();
    res.json(status);
  } catch (error) {
    console.error('Error getting bot status:', error);
    res.status(500).json({ error: 'Failed to get bot status' });
  }
});

// Manually run the bot (admin only)
router.post('/run', isAdminAuthenticated, hasAdminRole(['owner', 'admin']), async (req: Request, res: Response) => {
  try {
    const runId = await botService.runBot();
    if (runId) {
      res.json({ 
        success: true, 
        runId, 
        message: 'Bot execution started successfully. Check logs for details.' 
      });
    } else {
      res.status(409).json({ 
        success: false, 
        message: 'Bot is already running. Please try again later.' 
      });
    }
  } catch (error) {
    console.error('Error running bot:', error);
    res.status(500).json({ error: 'Failed to run bot' });
  }
});

// Update bot settings (admin only)
router.put('/settings', isAdminAuthenticated, hasAdminRole(['owner']), async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      isActive: z.boolean(),
      refreshInterval: z.number().int().min(60, 'Interval must be at least 60 seconds')
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { isActive, refreshInterval } = result.data;
    
    await botService.updateSettings(isActive, refreshInterval);
    
    res.json({
      success: true,
      message: isActive
        ? `Bot activated with refresh interval of ${refreshInterval} seconds`
        : 'Bot deactivated'
    });
  } catch (error) {
    console.error('Error updating bot settings:', error);
    res.status(500).json({ error: 'Failed to update bot settings' });
  }
});

// Get bot execution logs (admin only)
router.get('/logs', isAdminAuthenticated, async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;
    
    const logs = await botService.getExecutionLogs(limit, offset);
    res.json(logs);
  } catch (error) {
    console.error('Error getting bot logs:', error);
    res.status(500).json({ error: 'Failed to get bot logs' });
  }
});

export default router;