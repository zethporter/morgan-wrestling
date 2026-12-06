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
import {
	childEnv,
	DATABASES,
	type DbName,
	dbUrl,
	PACKAGE_DIR,
	reachable,
} from './local-db';

function migrate(name: DbName) {
	console.log(`\n== ${name}: migrating ${dbUrl(name)} ==`);
	const r = spawnSync('bun', ['--bun', 'drizzle-kit', 'migrate'], {
		cwd: PACKAGE_DIR[name],
		stdio: 'inherit',
		env: childEnv(name),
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
