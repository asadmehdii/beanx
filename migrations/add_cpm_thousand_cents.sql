-- Add canonical CPM per thousand in cents
ALTER TABLE brands
  ADD COLUMN IF NOT EXISTS cpm_thousand_cents INTEGER NOT NULL DEFAULT 0;

-- Backfill from payout_per_million_cents if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='brands' AND column_name='payout_per_million_cents'
  ) THEN
    UPDATE brands
      SET cpm_thousand_cents = GREATEST(0, COALESCE(payout_per_million_cents,0) / 1000)
      WHERE cpm_thousand_cents = 0;
  END IF;
END$$;

-- Backfill from payout_per_million (assume cents per million) if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='brands' AND column_name='payout_per_million'
  ) THEN
    UPDATE brands
      SET cpm_thousand_cents = GREATEST(0, COALESCE(cpm_thousand_cents,0))
      WHERE cpm_thousand_cents IS NULL;
  END IF;
END$$; 