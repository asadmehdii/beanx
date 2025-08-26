-- Add creator validation fields to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'pending';
ALTER TABLE users ADD COLUMN IF NOT EXISTS approved_category TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS approved_by_admin_id INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS social_data JSONB DEFAULT '{}';

-- Add foreign key constraint for admin who approved the user
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_approved_by_admin'
    ) THEN
        ALTER TABLE users ADD CONSTRAINT fk_approved_by_admin
            FOREIGN KEY (approved_by_admin_id) REFERENCES admin_users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Create creator_categories table for managing categories
CREATE TABLE IF NOT EXISTS creator_categories (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Insert default categories
INSERT INTO creator_categories (name, description)
VALUES 
    ('beauty', 'Beauty and makeup content creators'),
    ('clipper', 'Video game clip creators'),
    ('gaming', 'Gaming content creators'),
    ('humor', 'Comedy and humor content creators'),
    ('lifestyle', 'Lifestyle content creators')
ON CONFLICT (name) DO NOTHING; 