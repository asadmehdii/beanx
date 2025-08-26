-- Add stripe_account_id column to users table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                  WHERE table_name='users' AND column_name='stripe_account_id') THEN
        ALTER TABLE users ADD COLUMN stripe_account_id TEXT;
    END IF;
END $$;

-- Add stripe_account_status column to users table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                  WHERE table_name='users' AND column_name='stripe_account_status') THEN
        ALTER TABLE users ADD COLUMN stripe_account_status TEXT;
    END IF;
END $$;

-- Add stripe_onboarding_complete column to users table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                  WHERE table_name='users' AND column_name='stripe_onboarding_complete') THEN
        ALTER TABLE users ADD COLUMN stripe_onboarding_complete BOOLEAN DEFAULT FALSE;
    END IF;
END $$;

-- Create index on stripe_account_id for faster lookups
CREATE INDEX IF NOT EXISTS users_stripe_account_id_idx ON users(stripe_account_id); 