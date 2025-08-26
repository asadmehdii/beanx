-- Add tokenSecret column to connected_accounts if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                  WHERE table_name='connected_accounts' AND column_name='token_secret') THEN
        ALTER TABLE connected_accounts ADD COLUMN token_secret TEXT;
    END IF;
END $$;

-- Create auto_post_settings table if it doesn't exist
CREATE TABLE IF NOT EXISTS auto_post_settings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
  enabled BOOLEAN DEFAULT FALSE,
  youtube_enabled BOOLEAN DEFAULT TRUE,
  twitter_enabled BOOLEAN DEFAULT TRUE,
  instagram_enabled BOOLEAN DEFAULT TRUE,
  tiktok_enabled BOOLEAN DEFAULT TRUE,
  schedule_type TEXT DEFAULT 'immediate' NOT NULL,
  scheduled_time TIMESTAMP,
  default_title TEXT,
  default_description TEXT,
  default_hashtags TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create index on user_id for faster lookups
CREATE INDEX IF NOT EXISTS auto_post_settings_user_id_idx ON auto_post_settings(user_id);