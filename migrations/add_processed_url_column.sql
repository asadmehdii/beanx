-- Add processed_url column to videos table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'videos' AND column_name = 'processed_url'
    ) THEN
        ALTER TABLE "videos" ADD COLUMN "processed_url" TEXT;
        RAISE NOTICE 'Added processed_url column to videos table';
    ELSE
        RAISE NOTICE 'processed_url column already exists in videos table';
    END IF;
END $$; 