import { db } from '../server/db';
import { sql } from 'drizzle-orm';

async function run() {
	console.log('🔧 Starting migration: earnings_cents + protection on published_videos');
	try {
		// 1) Add earnings_cents column if not exists
		await db.execute(sql`
			DO $$
			BEGIN
				IF NOT EXISTS (
					SELECT 1 FROM information_schema.columns 
					WHERE table_name = 'published_videos' AND column_name = 'earnings_cents'
				) THEN
					ALTER TABLE published_videos ADD COLUMN earnings_cents BIGINT NOT NULL DEFAULT 0;
					RAISE NOTICE 'Added column published_videos.earnings_cents';
				END IF;
			END $$;
		`);

		// 2) Helpful indexes
		await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_pv_brand_id ON published_videos(brand_id);`);
		await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_pv_published_at ON published_videos(published_at);`);

		// 3) Guard: prevent DELETEs on published_videos
		await db.execute(sql`
			CREATE OR REPLACE FUNCTION pv_prevent_delete() RETURNS trigger AS $$
			BEGIN
				RAISE EXCEPTION 'Deletion of published_videos rows is not allowed';
				RETURN NULL;
			END;$$ LANGUAGE plpgsql;
		`);
		await db.execute(sql`
			DO $$
			BEGIN
				IF NOT EXISTS (
					SELECT 1 FROM pg_trigger WHERE tgname = 'before_delete_pv'
				) THEN
					CREATE TRIGGER before_delete_pv
					BEFORE DELETE ON published_videos
					FOR EACH ROW EXECUTE FUNCTION pv_prevent_delete();
				END IF;
			END $$;
		`);

		// 4) Guard: protect post_url from being cleared; and external_url if exists
		await db.execute(sql`
			CREATE OR REPLACE FUNCTION pv_protect_links() RETURNS trigger AS $$
			BEGIN
				-- Protect post_url
				IF TG_OP = 'UPDATE' THEN
					IF NEW.post_url IS NULL OR NEW.post_url = '' THEN
						RAISE EXCEPTION 'Clearing post_url is not allowed';
					END IF;
					-- Optionally protect external_url if column exists
					BEGIN
						PERFORM 1 FROM information_schema.columns 
						WHERE table_name='published_videos' AND column_name='external_url';
						IF FOUND THEN
							IF NEW.external_url IS NULL OR NEW.external_url = '' THEN
								RAISE EXCEPTION 'Clearing external_url is not allowed';
							END IF;
						END IF;
					EXCEPTION WHEN others THEN
						-- Ignore if column check fails
						NULL;
					END;
				END IF;
				RETURN NEW;
			END;$$ LANGUAGE plpgsql;
		`);
		await db.execute(sql`
			DO $$
			BEGIN
				IF NOT EXISTS (
					SELECT 1 FROM pg_trigger WHERE tgname = 'before_update_pv_links'
				) THEN
					CREATE TRIGGER before_update_pv_links
					BEFORE UPDATE OF post_url ON published_videos
					FOR EACH ROW EXECUTE FUNCTION pv_protect_links();
				END IF;
			END $$;
		`);

		console.log('✅ Migration completed');
	} catch (e) {
		console.error('❌ Migration failed', e);
		process.exit(1);
	}
}

run(); 