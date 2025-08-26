-- Add AI verdict fields to videos table
ALTER TABLE videos
ADD COLUMN IF NOT EXISTS ai_verdict JSONB,
ADD COLUMN IF NOT EXISTS ai_score REAL,
ADD COLUMN IF NOT EXISTS ai_decision VARCHAR(20),
ADD COLUMN IF NOT EXISTS ai_borderline BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ai_reasons TEXT[];

-- Add index on ai_decision for faster filtering
CREATE INDEX IF NOT EXISTS idx_videos_ai_decision ON videos(ai_decision);

-- Add index on ai_borderline for faster filtering
CREATE INDEX IF NOT EXISTS idx_videos_ai_borderline ON videos(ai_borderline);

-- Comment on columns
COMMENT ON COLUMN videos.ai_verdict IS 'Raw JSON result from AI validation';
COMMENT ON COLUMN videos.ai_score IS 'Combined confidence score (0.6*visual + 0.4*textual)';
COMMENT ON COLUMN videos.ai_decision IS 'Final decision: accepted, rejected';
COMMENT ON COLUMN videos.ai_borderline IS 'Whether the decision was borderline (score between 0.4-0.7)';
COMMENT ON COLUMN videos.ai_reasons IS 'Array of reasons for the decision';

-- Update schema version
INSERT INTO schema_version (version, description, applied_at)
VALUES (
  (SELECT COALESCE(MAX(version), 0) + 1 FROM schema_version),
  'Add AI verdict fields to videos table',
  NOW()
)
ON CONFLICT DO NOTHING; 