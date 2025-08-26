import { fileURLToPath } from 'url';
import path from 'path';

async function main() {
	try {
		if (process.env.DATABASE_URL) {
			// Just test connection; schema managed elsewhere or via app
			const { Pool } = await import('@neondatabase/serverless');
			const pool = new Pool({ connectionString: process.env.DATABASE_URL });
			await pool.query('SELECT NOW()');
			console.log('✅ Migration check: Postgres reachable.');
			await pool.end();
			return;
		}

		// Fallback: initialize SQLite dev database
		const { initializeDatabase } = await import('../db-local.js');
		await initializeDatabase();
		console.log('✅ Migration complete for SQLite dev database');
	} catch (err) {
		console.error('❌ Migration failed:', err);
		process.exit(1);
	}
}

main(); 