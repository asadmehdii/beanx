ALTER TABLE published_videos
  ADD COLUMN IF NOT EXISTS views_already_paid INTEGER NOT NULL DEFAULT 0;

-- Optional: backfill to 0 where NULL
UPDATE published_videos SET views_already_paid = 0 WHERE views_already_paid IS NULL; 