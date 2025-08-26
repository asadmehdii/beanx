-- Update videos table to handle new AI safety fields
ALTER TABLE videos
ADD COLUMN IF NOT EXISTS ai_verdict JSONB,
ADD COLUMN IF NOT EXISTS safety_confidence REAL;

-- Add index on safety_confidence for faster filtering
CREATE INDEX IF NOT EXISTS idx_videos_safety_confidence ON videos(safety_confidence);

-- Comment on columns
COMMENT ON COLUMN videos.ai_verdict IS 'Raw JSON result from AI safety validation';
COMMENT ON COLUMN videos.safety_confidence IS 'Confidence score from AI safety validation';

-- Drop old AI analysis columns that are no longer needed
ALTER TABLE videos
DROP COLUMN IF EXISTS ai_analysis_status,
DROP COLUMN IF EXISTS ai_analysis_reason,
DROP COLUMN IF EXISTS ai_analysis_details,
DROP COLUMN IF EXISTS ai_score,
DROP COLUMN IF EXISTS ai_decision,
DROP COLUMN IF EXISTS ai_borderline,
DROP COLUMN IF EXISTS ai_reasons; 