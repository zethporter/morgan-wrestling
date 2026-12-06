#!/usr/bin/env bun
/**
 * Seeds the LOCAL development databases (idempotent; safe to rerun).
 *
 *   bun scripts/seed-local.ts [auth|app]...   (default: both)
 *
 * Runs each package's own `scripts/seed.ts` (they need that package's
 * dependencies) with the isolated environment from `childEnv`.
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

const requested = process.argv.slice(2) as DbName[];
const names = requested.length
	? requested
	: (Object.keys(DATABASES) as DbName[]);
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
	for (const n of names) {
		console.log(`\n== ${n}: seeding ${dbUrl(n)} ==`);
		const r = spawnSync('bun', ['scripts/seed.ts'], {
			cwd: PACKAGE_DIR[n],
			stdio: 'inherit',
			env: childEnv(n),
		});
		if (r.status !== 0) throw new Error(`${n} seed failed (exit ${r.status})`);
	}
} catch (e) {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
}
