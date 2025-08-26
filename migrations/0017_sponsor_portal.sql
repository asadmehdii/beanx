-- Sponsor Portal migration
-- 1) Portal codes table
CREATE TABLE IF NOT EXISTS brand_portal_codes (
  id SERIAL PRIMARY KEY,
  brand_id INTEGER NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  last_used_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2) Brands additional fields
ALTER TABLE brands ADD COLUMN IF NOT EXISTS default_cpm INTEGER NULL;
ALTER TABLE brands ADD COLUMN IF NOT EXISTS criteria_primary TEXT NULL;
ALTER TABLE brands ADD COLUMN IF NOT EXISTS criteria_examples TEXT NULL;

-- 3) Campaign optional CPM
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS cpm INTEGER NULL;

-- 4) Ensure brand_id exists on published_videos and backfill from videos
ALTER TABLE published_videos ADD COLUMN IF NOT EXISTS brand_id INTEGER NULL;
ALTER TABLE published_videos ADD CONSTRAINT IF NOT EXISTS published_videos_brand_fk FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL;

-- Backfill brand_id from videos.brand_id when possible
UPDATE published_videos pv
SET brand_id = v.brand_id
FROM videos v
WHERE pv.video_id = v.id
  AND pv.brand_id IS NULL
  AND v.brand_id IS NOT NULL;

-- Helpful indexes for portal queries
CREATE INDEX IF NOT EXISTS idx_published_videos_brand_status_date ON published_videos(brand_id, status, published_at);
CREATE INDEX IF NOT EXISTS idx_videos_brand_id ON videos(brand_id); 