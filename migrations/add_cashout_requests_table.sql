-- Add payment_requests table if it doesn't exist
CREATE TABLE IF NOT EXISTS payment_requests (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', -- pending, confirmed, rejected 
    processed_at TIMESTAMP,
    processed_by_admin_id INTEGER REFERENCES admin_users(id),
    stripe_account_id TEXT,
    stripe_transfer_id TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index on user_id for faster lookups
CREATE INDEX IF NOT EXISTS payment_requests_user_id_idx ON payment_requests(user_id);

-- Create index on status for faster filtering
CREATE INDEX IF NOT EXISTS payment_requests_status_idx ON payment_requests(status);

-- Update the schema in schema.ts
-- Note: This won't actually update the TypeScript file, but serves as a reminder
-- to update the corresponding schema definition. 