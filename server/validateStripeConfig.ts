/**
 * Validate Stripe environment variables at startup
 * IMPORTANT: Restart the server after changing .env variables
 */
function validateStripeConfig() {
  const { 
    NODE_ENV,
    STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET,
    STRIPE_REFRESH_URL,
    STRIPE_RETURN_URL
  } = process.env;

  // Check if NODE_ENV is valid
  if (NODE_ENV !== 'development' && NODE_ENV !== 'production') {
    console.error('ERROR: NODE_ENV must be either "development" or "production"');
    console.error('Current NODE_ENV:', NODE_ENV);
    process.exit(1);
  }

  // Check if required Stripe variables are set
  const missingVars = [];
  if (!STRIPE_SECRET_KEY) missingVars.push('STRIPE_SECRET_KEY');
  if (!STRIPE_WEBHOOK_SECRET) missingVars.push('STRIPE_WEBHOOK_SECRET');
  if (!STRIPE_REFRESH_URL) missingVars.push('STRIPE_REFRESH_URL');
  if (!STRIPE_RETURN_URL) missingVars.push('STRIPE_RETURN_URL');

  if (missingVars.length > 0) {
    console.error(`WARNING: Missing recommended Stripe environment variables: ${missingVars.join(', ')}`);
    console.error('Stripe integration will not work properly without these variables');
  } else {
    console.log('Stripe Configuration:');
    console.log('- Stripe Secret Key:', STRIPE_SECRET_KEY ? '✓ Set' : '✗ Missing');
    console.log('- Stripe Webhook Secret:', STRIPE_WEBHOOK_SECRET ? '✓ Set' : '✗ Missing');
    console.log('- Stripe Refresh URL:', STRIPE_REFRESH_URL);
    console.log('- Stripe Return URL:', STRIPE_RETURN_URL);
  }
}

// Run validation
validateStripeConfig();

export default validateStripeConfig;

// Add named exports for the functions that routes.ts needs
export const createCheckoutSession = () => {
  // Placeholder implementation
  throw new Error('createCheckoutSession not implemented');
};

export const handleStripeWebhook = () => {
  // Placeholder implementation
  throw new Error('handleStripeWebhook not implemented');
}; 