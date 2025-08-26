import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from server and project root (server first, then root as fallback)
const rootEnvPath = path.resolve(__dirname, '..', '..', '.env');
const serverEnvPath = path.resolve(__dirname, '..', '.env');

if (fs.existsSync(serverEnvPath)) {
	dotenv.config({ path: serverEnvPath });
}
if (fs.existsSync(rootEnvPath)) {
	dotenv.config({ path: rootEnvPath });
}

const IS_DEV = process.env.NODE_ENV !== 'production';

function getRequired(key: string): string {
	const val = process.env[key];
	if (!val) {
		throw new Error(`Missing required env: ${key}`);
	}
	return val;
}

function getOptional<T extends string = string>(key: string, defaultValue?: T): T | undefined {
	const val = process.env[key];
	return (val as T) ?? defaultValue;
}

function has(key: string): boolean {
	return typeof process.env[key] === 'string' && process.env[key]!.length > 0;
}

function summary(): string {
	const db = has('DATABASE_URL') ? 'postgres' : 'sqlite';
	const stripe = has('STRIPE_SECRET_KEY') ? 'enabled' : 'disabled';
	const cronEnabled = (process.env.ENABLE_CRON ?? 'false').toLowerCase() === 'true';
	const cron = cronEnabled ? 'enabled' : 'disabled';
	return `env=${process.env.NODE_ENV || 'development'} db=${db} stripe=${stripe} cron=${cron}`;
}

export const env = {
	IS_DEV,
	isProd: () => !IS_DEV,
	isDev: () => IS_DEV,
	getRequired,
	getOptional,
	has,
	summary,
}; 