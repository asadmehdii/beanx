-- videos: colonnes IA (ajout si manquantes)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='videos' AND column_name='ai_analysis_status'
  ) THEN
    ALTER TABLE videos ADD COLUMN ai_analysis_status TEXT; -- 'pending'|'processing'|'accepted'|'rejected'|'error'|'review'
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='videos' AND column_name='ai_analysis_reason'
  ) THEN
    ALTER TABLE videos ADD COLUMN ai_analysis_reason TEXT; -- message court humain
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='videos' AND column_name='ai_score'
  ) THEN
    ALTER TABLE videos ADD COLUMN ai_score REAL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='videos' AND column_name='ai_decision'
  ) THEN
    ALTER TABLE videos ADD COLUMN ai_decision TEXT; -- 'ACCEPT'|'REJECT'|'REVIEW'
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='videos' AND column_name='ai_borderline'
  ) THEN
    ALTER TABLE videos ADD COLUMN ai_borderline BOOLEAN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='videos' AND column_name='ai_reasons'
  ) THEN
    ALTER TABLE videos ADD COLUMN ai_reasons TEXT[]; -- array de raisons
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='videos' AND column_name='ai_verdict'
  ) THEN
    ALTER TABLE videos ADD COLUMN ai_verdict JSONB; -- réponse brute modèle
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='videos' AND column_name='safety_confidence'
  ) THEN
    ALTER TABLE videos ADD COLUMN safety_confidence REAL;
  END IF;
END $$; 