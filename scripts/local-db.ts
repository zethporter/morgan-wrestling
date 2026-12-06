/**
 * Shared constants for the local development databases.
 *
 * Both databases are libsql servers on loopback. The app code is unchanged:
 * the production `@tursodatabase/serverless` driver talks HTTP to them exactly
 * as it does to Turso, with a dummy token.
 */
import { join } from 'node:path';

export const ROOT = join(import.meta.dirname, '..');
export const LOCAL_DIR = join(ROOT, '.local');

export const DEV_TOKEN = 'local';

export const DATABASES = {
	auth: { container: 'mw-dev-auth', port: 8081 },
	app: { container: 'mw-dev-app', port: 8080 },
} as const;

export type DbName = keyof typeof DATABASES;

export const dbUrl = (name: DbName) => `http://127.0.0.1:${DATABASES[name].port}`;

/**
 * Throws unless `url` is plain-HTTP loopback. Every script that writes to a
 * database (migrate, seed, reset) must call this first, so a stray production
 * `TURSO_*` value in the environment can never be targeted by dev tooling.
 */
export function assertLoopback(url: string | undefined, label: string): string {
	if (!url) {
		throw new Error(`${label} is not set`);
	}
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		throw new Error(`${label} is not a valid URL`);
	}
	const isLoopback =
		parsed.protocol === 'http:' &&
		(parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
	if (!isLoopback) {
		throw new Error(
			`Refusing to run: ${label} must be http://127.0.0.1 or http://localhost ` +
				`(got ${parsed.protocol}//${parsed.hostname}). Local tooling never targets remote databases.`,
		);
	}
	return url;
}
