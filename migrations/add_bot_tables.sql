-- Create bot_settings table
CREATE TABLE IF NOT EXISTS "bot_settings" (
  "id" SERIAL PRIMARY KEY,
  "is_active" BOOLEAN DEFAULT TRUE,
  "refresh_interval" INTEGER DEFAULT 3600,
  "last_run" TIMESTAMP,
  "created_at" TIMESTAMP DEFAULT NOW(),
  "updated_at" TIMESTAMP DEFAULT NOW()
);

-- Create bot_execution_logs table
CREATE TABLE IF NOT EXISTS "bot_execution_logs" (
  "id" SERIAL PRIMARY KEY,
  "start_time" TIMESTAMP DEFAULT NOW(),
  "end_time" TIMESTAMP,
  "status" TEXT DEFAULT 'pending',
  "videos_processed" INTEGER DEFAULT 0,
  "views_updated" INTEGER DEFAULT 0,
  "earnings_updated" REAL DEFAULT 0,
  "errors" TEXT,
  "details" JSONB
);

-- Insert default bot settings if not exists
INSERT INTO "bot_settings" ("is_active", "refresh_interval")
SELECT TRUE, 3600
WHERE NOT EXISTS (SELECT 1 FROM "bot_settings"); 