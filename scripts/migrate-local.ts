#!/usr/bin/env bun
/**
 * Applies drizzle migrations to the LOCAL development databases only.
 *
 *   bun scripts/migrate-local.ts [auth|app]...   (default: both)
 *
 * Safety: the child process gets an explicit environment built here, never
 * the caller's. Real env vars take precedence over the `.env` files Bun
 * auto-loads from each package directory, so production credentials in
 * `packages/*\/.env` or the shell cannot leak in. Targets are also asserted to
 * be loopback before anything runs.
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import {
	assertLoopback,
	DATABASES,
	DEV_TOKEN,
	type DbName,
	dbUrl,
	ROOT,
} from './local-db';

const PACKAGE_DIR: Record<DbName, string> = {
	auth: join(ROOT, 'packages/auth'),
	app: join(ROOT, 'packages/db'),
};

async function reachable(name: DbName) {
	try {
		return (await fetch(`${dbUrl(name)}/health`)).ok;
	} catch {
		return false;
	}
}

function migrate(name: DbName) {
	const url = assertLoopback(dbUrl(name), `${name} database URL`);
	// Each drizzle.config.ts reads its own variable names; set exactly the pair
	// it will read, and no others, so a package can never see the other's DB.
	const env: Record<string, string> =
		name === 'auth'
			? {
					TURSO_BETTER_AUTH_CONNECTION_URL: url,
					TURSO_BETTER_AUTH_TOKEN: DEV_TOKEN,
				}
			: { TURSO_CONNECTION_URL: url, TURSO_TOKEN: DEV_TOKEN };

	console.log(`\n== ${name}: migrating ${url} ==`);
	const r = spawnSync('bun', ['--bun', 'drizzle-kit', 'migrate'], {
		cwd: PACKAGE_DIR[name],
		stdio: 'inherit',
		env: {
			// Minimal base: PATH/HOME only, not the caller's TURSO_* values.
			PATH: process.env.PATH ?? '',
			HOME: process.env.HOME ?? '',
			...env,
		},
	});
	if (r.status !== 0) {
		throw new Error(`${name} migration failed (exit ${r.status})`);
	}
}

const requested = process.argv.slice(2) as DbName[];
const names = requested.length ? requested : (Object.keys(DATABASES) as DbName[]);
for (const n of names) {
	if (!(n in DATABASES)) {
		console.error(`unknown database "${n}" (expected auth or app)`);
		process.exit(1);
	}
}

try {
	for (const n of names) {
		if (!(await reachable(n))) {
			throw new Error(`${n} database is not running. Run: bun run db:local:up`);
		}
	}
	for (const n of names) migrate(n);
	console.log('\nLocal migrations complete.');
} catch (e) {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
}
