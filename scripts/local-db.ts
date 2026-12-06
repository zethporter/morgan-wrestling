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

export const PACKAGE_DIR: Record<DbName, string> = {
	auth: join(ROOT, 'packages/auth'),
	app: join(ROOT, 'packages/db'),
};

export async function reachable(name: DbName) {
	try {
		return (await fetch(`${dbUrl(name)}/health`)).ok;
	} catch {
		return false;
	}
}

/**
 * The complete environment for a child process that works on one local
 * database. Deliberately NOT derived from the caller's env: real env vars beat
 * the `.env` files Bun auto-loads from package dirs, so setting the pair
 * explicitly keeps production credentials out. Each package's config reads its
 * own variable names, so only that package's pair is set.
 */
export function childEnv(name: DbName): Record<string, string> {
	const url = assertLoopback(dbUrl(name), `${name} database URL`);
	return {
		PATH: process.env.PATH ?? '',
		HOME: process.env.HOME ?? '',
		...(name === 'auth'
			? {
					TURSO_BETTER_AUTH_CONNECTION_URL: url,
					TURSO_BETTER_AUTH_TOKEN: DEV_TOKEN,
					BETTER_AUTH_SECRET: 'local-dev-secret-not-for-production-0123456789',
					BETTER_AUTH_URL: 'http://localhost:3000',
				}
			: { TURSO_CONNECTION_URL: url, TURSO_TOKEN: DEV_TOKEN }),
	};
}
