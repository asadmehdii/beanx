-- Add ai_prompt column to brands table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'brands' AND column_name = 'ai_prompt'
    ) THEN
        ALTER TABLE "brands" ADD COLUMN "ai_prompt" TEXT;
    END IF;
END $$; 