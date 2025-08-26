import express from 'express';
import Stripe from 'stripe';
import { isAuthenticated } from '../auth.js';
import { db } from '../db.js';
import { users, paymentRecords } from '../../shared/schema.js';
import { eq } from 'drizzle-orm';


const router = express.Router();

// Initialiser Stripe avec la clé secrète
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '');

/**
 * Créer un compte Stripe Connect Express pour l'utilisateur
 * et générer un lien d'onboarding
 */
router.post('/create-stripe-account', isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.user?.id;
    
    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }
    
    // Récupérer les informations de l'utilisateur
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId));
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    // Vérifier si l'utilisateur a déjà un compte Stripe
    if (user.stripeAccountId) {
      // Si l'utilisateur a déjà un compte, générer un lien de mise à jour
      const accountLink = await stripe.accountLinks.create({
        account: user.stripeAccountId,
        refresh_url: process.env.STRIPE_REFRESH_URL || '',
        return_url: process.env.STRIPE_RETURN_URL || '',
        type: 'account_onboarding',
      });
      
      return res.status(200).json({
        success: true,
        url: accountLink.url,
        accountId: user.stripeAccountId
      });
    }
    
    // Créer un nouveau compte Stripe Connect Express
    const account = await stripe.accounts.create({
      type: 'express',
      country: 'US', // Par défaut, peut être modifié selon les besoins
      email: user.email,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: 'individual',
      business_profile: {
        url: process.env.STRIPE_BUSINESS_URL || 'https://beanx.com',
        mcc: '5734', // Code pour les services informatiques
      },
      metadata: {
        userId: userId.toString(),
      },
    });
    
    // Stocker l'ID du compte Stripe dans la base de données
    await db
      .update(users)
      .set({ stripeAccountId: account.id })
      .where(eq(users.id, userId));
    
    // Générer un lien d'onboarding
    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: process.env.STRIPE_REFRESH_URL || '',
      return_url: process.env.STRIPE_RETURN_URL || '',
      type: 'account_onboarding',
    });
    
    res.status(200).json({
      success: true,
      url: accountLink.url,
      accountId: account.id
    });
  } catch (error) {
    console.error('Error creating Stripe account:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to create Stripe account'
    });
  }
});

/**
 * Vérifier le statut d'un compte Stripe Connect
 */
router.get('/account-status', isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.user?.id;
    
    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }
    
    // Récupérer les informations de l'utilisateur
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId));
    
    if (!user || !user.stripeAccountId) {
      return res.status(404).json({
        success: false,
        message: 'No Stripe account found for this user',
        hasAccount: false
      });
    }
    
    // Récupérer les informations du compte Stripe
    const account = await stripe.accounts.retrieve(user.stripeAccountId);
    const requirementsDue = (account.requirements?.currently_due?.length || 0);
    
    res.status(200).json({
      success: true,
      accountId: user.stripeAccountId,
      hasAccount: true,
      isEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
      chargesEnabled: account.charges_enabled,
      requirements: account.requirements,
      requirementsDue,
    });
  } catch (error) {
    console.error('Error checking Stripe account status:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to check Stripe account status'
    });
  }
});

/**
 * Cashout de l'argent de l'utilisateur vers son compte Stripe Connect Express
 */
router.post('/cashout', isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.user?.id;
    
    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }
    
    // Récupérer les informations de l'utilisateur
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        stripeAccountId: users.stripeAccountId
      })
      .from(users)
      .where(eq(users.id, userId));
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    // Si l'utilisateur n'a pas de compte Stripe, créer un compte et rediriger vers l'onboarding
    if (!user.stripeAccountId) {
      // Créer un nouveau compte Stripe Connect Express
      const account = await stripe.accounts.create({
        type: 'express',
        country: 'US',
        email: user.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_type: 'individual',
        business_profile: {
          url: process.env.STRIPE_BUSINESS_URL || 'https://beanx.com',
          mcc: '5734',
        },
        metadata: {
          userId: userId.toString(),
        },
      });
      
      // Stocker l'ID du compte Stripe dans la base de données
      await db
        .update(users)
        .set({ stripeAccountId: account.id })
        .where(eq(users.id, userId));
      
      // Générer un lien d'onboarding
      const accountLink = await stripe.accountLinks.create({
        account: account.id,
        refresh_url: process.env.STRIPE_REFRESH_URL || '',
        return_url: process.env.STRIPE_RETURN_URL || '',
        type: 'account_onboarding',
      });
      
      return res.status(200).json({
        success: false,
        needsOnboarding: true,
        onboardingUrl: accountLink.url,
        message: 'Please complete the Stripe onboarding process'
      });
    }
    
    // Récupérer le statut du compte Stripe
    const account = await stripe.accounts.retrieve(user.stripeAccountId);
    
    // Vérifier si le compte est activé pour les paiements
    // Si le compte n'est pas configuré, rediriger vers l'onboarding
    if (!account.payouts_enabled || !account.charges_enabled || !account.details_submitted) {
      // Générer un lien d'onboarding pour mettre à jour le compte
      const accountLink = await stripe.accountLinks.create({
        account: user.stripeAccountId,
        refresh_url: process.env.STRIPE_REFRESH_URL || '',
        return_url: process.env.STRIPE_RETURN_URL || '',
        type: 'account_onboarding',
      });
      
      return res.status(200).json({
        success: false,
        needsOnboarding: true,
        onboardingUrl: accountLink.url,
        message: 'Please complete the Stripe onboarding process'
      });
    }
    
    // Si on arrive ici, le compte est configuré correctement
    // Récupérer le solde disponible de l'utilisateur
    const balance = 0; // TODO: Implement balance calculation
    
    if (balance <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'No funds available for cashout.' 
      });
    }
    
    // Utiliser le nouveau service de cashout Stripe
    // TODO: Implement Stripe cashout request
    const cashoutResult = { success: true, id: 'temp_id', message: 'Cashout request created (placeholder)' };

    if (!cashoutResult.success) {
      return res.status(400).json({
        success: false,
        message: cashoutResult.message
      });
    }
    
    // Réinitialiser le solde disponible de l'utilisateur
    // TODO: Implement cashout recording
    
    return res.status(200).json({
      success: true,
      id: cashoutResult.id,
      message: 'Cashout request received. You will receive your payment within a few days.',
      amount: balance
    });
  } catch (error) {
    console.error('Error processing Stripe cashout:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to process cashout'
    });
  }
});

/**
 * Webhook pour recevoir les événements Stripe
 * Note: Cet endpoint devrait être configuré dans le dashboard Stripe
 */
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];

  if (!sig) {
    return res.status(400).send('Missing Stripe signature');
  }

  try {
    const event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || ''
    );

    console.log(`[Stripe] Webhook received: ${event.id} type=${event.type}`);

    switch (event.type) {
      case 'account.updated': {
        const account = event.data.object as Stripe.Account;
        const payoutsEnabled = !!account.payouts_enabled;
        const detailsSubmitted = !!account.details_submitted;
        const requirementsDue = (account.requirements?.currently_due?.length || 0);

        // Find user by stripe_account_id and persist flags
        try {
          const [userRow] = await db.select().from(users).where(eq(users.stripeAccountId, account.id));
          if (userRow) {
            await db.update(users)
              .set({
                stripeAccountStatus: payoutsEnabled ? 'enabled' : 'disabled',
                stripeOnboardingComplete: detailsSubmitted,
              })
              .where(eq(users.id, userRow.id));
            console.log(`[Stripe] account.updated persisted for user ${userRow.id}: payoutsEnabled=${payoutsEnabled}, detailsSubmitted=${detailsSubmitted}, due=${requirementsDue}`);
          } else {
            console.warn(`[Stripe] account.updated for unknown account ${account.id}`);
          }
        } catch (persistErr) {
          console.error('[Stripe] Failed to persist account.updated:', persistErr);
        }
        break;
      }
      case 'payout.created':
      case 'payout.paid':
      case 'payout.failed': {
        const payout = event.data.object as Stripe.Payout;
        console.log(`[Stripe] Payout ${payout.id} ${event.type}`);
        break;
      }
      default:
        console.log(`[Stripe] Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error: unknown) {
    console.error('Error processing Stripe webhook:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(400).send(`Webhook Error: ${errorMessage}`);
  }
});

export default router; 