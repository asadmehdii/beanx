import { Router, Request, Response } from 'express';
import { PaymentMethodsService } from '../payments/methods.js';

import { isAuthenticated } from '../auth.js';
import { z } from 'zod';
import Stripe from 'stripe';
import { db } from '../db.js';
import { users } from '../../shared/schema.js';
import { eq } from 'drizzle-orm';

const router = Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '');

// Get all payment methods for the authenticated user
router.get('/methods', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const methods = await PaymentMethodsService.getUserPaymentMethods(userId);
    res.json(methods);
  } catch (error) {
    console.error('Error fetching payment methods:', error);
    res.status(500).json({ error: 'Failed to fetch payment methods' });
  }
});

// Connect Stripe account (create or generate onboarding link)
router.post('/connect', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!user.stripeAccountId) {
      const account = await stripe.accounts.create({
        type: 'express',
        email: user.email,
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        business_type: 'individual',
      });
      await db.update(users).set({ stripeAccountId: account.id }).where(eq(users.id, userId));
      const link = await stripe.accountLinks.create({
        account: account.id,
        refresh_url: process.env.STRIPE_REFRESH_URL || '',
        return_url: process.env.STRIPE_RETURN_URL || '',
        type: 'account_onboarding',
      });
      return res.json({ connected: false, url: link.url });
    }

    const account = await stripe.accounts.retrieve(user.stripeAccountId);
    const needsOnboarding = !account.details_submitted || (account.requirements?.currently_due?.length || 0) > 0;
    if (needsOnboarding) {
      const link = await stripe.accountLinks.create({
        account: user.stripeAccountId,
        refresh_url: process.env.STRIPE_REFRESH_URL || '',
        return_url: process.env.STRIPE_RETURN_URL || '',
        type: 'account_onboarding',
      });
      return res.json({ connected: true, needsOnboarding: true, url: link.url });
    }
    return res.json({ connected: true, payoutsEnabled: account.payouts_enabled, detailsSubmitted: account.details_submitted });
  } catch (error) {
    console.error('Error connecting Stripe:', error);
    res.status(500).json({ error: 'Failed to connect Stripe' });
  }
});

// Get Stripe account status
router.get('/account', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user || !user.stripeAccountId) return res.json({ connected: false });

    const account = await stripe.accounts.retrieve(user.stripeAccountId);
    const requirementsDue = (account.requirements?.currently_due?.length || 0);
    res.json({
      connected: true,
      payoutsEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
      requirementsDue,
      requirements: account.requirements,
    });
  } catch (error) {
    console.error('Error fetching Stripe account:', error);
    res.status(500).json({ error: 'Failed to fetch account' });
  }
});

// Create a cashout request (pending) using eligible views snapshot
router.post('/request', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user) return res.status(404).json({ error: 'User not found' });

    const amount = Number(req.body?.amount || 0);
    if (!user.stripeAccountId) {
      // Allow creating request even if no account; admins can surface error later
      console.warn(`[PAYMENTS] User ${userId} has no Stripe account; creating pending request anyway.`);
    }

    // If amount is 0 or not provided, default to available balance
    const effectiveAmount = amount > 0 ? amount : 0; // TODO: Implement balance calculation

    // TODO: Implement Stripe cashout request
    const result = { success: true, id: 'temp_id', message: 'Cashout request created (placeholder)' };

    if (!result.success) {
      return res.status(400).json({ success: false, message: result.message });
    }

    return res.status(201).json({
      success: true,
      id: result.id,
      status: 'pending',
      etaDays: 4,
      message: 'Your withdrawal request is pending review (up to 4 days).'
    });
  } catch (error) {
    console.error('Error creating cashout request:', error);
    res.status(500).json({ success: false, message: 'Failed to create cashout request' });
  }
});

// Add a new PayPal payment method
router.post('/methods/paypal', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      email: z.string().email('Invalid email address'),
      setAsDefault: z.boolean().optional()
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { email, setAsDefault = false } = result.data;
    const userId = req.user!.id;

    const method = await PaymentMethodsService.addPayPalMethod(userId, email, setAsDefault);
    res.status(201).json(method);
  } catch (error) {
    console.error('Error adding PayPal method:', error);
    res.status(500).json({ error: 'Failed to add PayPal method' });
  }
});

// Add a new crypto wallet payment method
router.post('/methods/crypto', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      walletAddress: z.string().min(10, 'Wallet address is too short'),
      currency: z.string().min(2, 'Currency code is required'),
      provider: z.enum(['metamask', 'manual']),
      setAsDefault: z.boolean().optional()
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { walletAddress, currency, provider, setAsDefault = false } = result.data;
    const userId = req.user!.id;

    const method = await PaymentMethodsService.addCryptoMethod(
      userId, 
      walletAddress, 
      currency, 
      provider as 'metamask' | 'manual', 
      setAsDefault
    );
    res.status(201).json(method);
  } catch (error) {
    console.error('Error adding crypto wallet:', error);
    res.status(500).json({ error: 'Failed to add crypto wallet' });
  }
});

// Add a new casino payment method
router.post('/methods/casino', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      casinoName: z.string().min(2, 'Casino name is required'),
      username: z.string().min(3, 'Username is too short'),
      setAsDefault: z.boolean().optional()
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { casinoName, username, setAsDefault = false } = result.data;
    const userId = req.user!.id;

    const method = await PaymentMethodsService.addCasinoMethod(
      userId, 
      casinoName, 
      username, 
      setAsDefault
    );
    res.status(201).json(method);
  } catch (error) {
    console.error('Error adding casino account:', error);
    res.status(500).json({ error: 'Failed to add casino account' });
  }
});

// Update a payment method
router.patch('/methods/:id', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().optional(),
      details: z.any().optional(),
      isDefault: z.boolean().optional()
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const methodId = parseInt(req.params.id);
    const userId = req.user!.id;

    const updatedMethod = await PaymentMethodsService.updatePaymentMethod(
      methodId,
      userId,
      result.data
    );

    if (!updatedMethod) {
      return res.status(404).json({ error: 'Payment method not found' });
    }

    res.json(updatedMethod);
  } catch (error) {
    console.error('Error updating payment method:', error);
    res.status(500).json({ error: 'Failed to update payment method' });
  }
});

// Delete a payment method
router.delete('/methods/:id', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const methodId = parseInt(req.params.id);
    const userId = req.user!.id;

    const success = await PaymentMethodsService.deletePaymentMethod(methodId, userId);

    if (!success) {
      return res.status(404).json({ error: 'Payment method not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting payment method:', error);
    res.status(500).json({ error: 'Failed to delete payment method' });
  }
});

// Set a payment method as default
router.post('/methods/:id/default', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const methodId = parseInt(req.params.id);
    const userId = req.user!.id;

    const success = await PaymentMethodsService.setDefaultPaymentMethod(methodId, userId);

    if (!success) {
      return res.status(404).json({ error: 'Payment method not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error setting default payment method:', error);
    res.status(500).json({ error: 'Failed to set default payment method' });
  }
});

// Get payment history
router.get('/history', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const history: any[] = []; // TODO: Implement payment history
    res.json(history);
  } catch (error) {
    console.error('Error fetching payment history:', error);
    res.status(500).json({ error: 'Failed to fetch payment history' });
  }
});

// Request a cashout
router.post('/cashout', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      amount: z.number().positive('Amount must be positive'),
      paymentMethodId: z.number().int('Invalid payment method ID')
    });

    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { amount, paymentMethodId } = result.data;
    const userId = req.user!.id;

    // Check if the amount exceeds available balance
    const availableBalance = 0; // TODO: Implement balance calculation

    if (amount > availableBalance) {
      return res.status(400).json({ 
        error: `Requested amount exceeds available balance. Available: $${availableBalance.toFixed(2)}` 
      });
    }

    // TODO: Implement cashout request
    const cashoutResult = { success: true, id: 'temp_id', message: 'Cashout request created (placeholder)' };

    if (!cashoutResult.success) {
      return res.status(400).json({ error: cashoutResult.message });
    }

    res.status(201).json({
      success: true,
      id: cashoutResult.id,
      message: cashoutResult.message
    });
  } catch (error) {
    console.error('Error processing cashout:', error);
    res.status(500).json({ error: 'Failed to process cashout' });
  }
});

// Get available balance
router.get('/balance', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const balance = 0; // TODO: Implement balance calculation
    res.json({ balance });
  } catch (error) {
    console.error('Error fetching available balance:', error);
    res.status(500).json({ error: 'Failed to fetch available balance' });
  }
});

export default router;