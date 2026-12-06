#!/usr/bin/env bun
/**
 * Seeds the local auth database with one user per role plus a few edge cases.
 * Run via `bun run db:seed:local` from the repo root; it refuses to run unless
 * the target is loopback. Idempotent: existing emails are skipped.
 *
 * Public sign-up is disabled in the app, so users are written through
 * better-auth's internal adapter with a hash from better-auth's own hasher
 * (the same one sign-in verifies against).
 */
import { assertLoopback } from '../../../scripts/local-db';
import { createAuth } from '../src/config';
import { createAuthDb } from '../src/db';

export const SEED_PASSWORD = 'devpassword123';

const url = assertLoopback(
	process.env.TURSO_BETTER_AUTH_CONNECTION_URL,
	'TURSO_BETTER_AUTH_CONNECTION_URL',
);

const USERS = [
	{ email: 'admin@example.com', name: 'Ada Admin', role: 'admin' },
	{ email: 'manager@example.com', name: 'Max Manager', role: 'manager' },
	{ email: 'coach@example.com', name: 'Casey Coach', role: 'coach' },
	{ email: 'contributor@example.com', name: 'Cory Contributor', role: 'contributor' },
	{ email: 'user@example.com', name: 'Uma User', role: 'user' },
	{ email: 'guest@example.com', name: 'Gus Guest (pending)', role: 'guest' },
	{
		email: 'banned@example.com',
		name: 'Bo Banned',
		role: 'user',
		banned: true,
		banReason: 'Seed data: indefinite ban',
	},
	{
		email: 'mustchange@example.com',
		name: 'Mia MustChange',
		role: 'user',
		mustChangePassword: true,
	},
] as const;

const auth = createAuth({
	db: createAuthDb(url, process.env.TURSO_BETTER_AUTH_TOKEN ?? ''),
});
const ctx = await auth.$context;
const hash = await ctx.password.hash(SEED_PASSWORD);

let created = 0;
for (const u of USERS) {
	if (await ctx.internalAdapter.findUserByEmail(u.email)) {
		console.log(`  skip    ${u.email} (exists)`);
		continue;
	}
	const user = await ctx.internalAdapter.createUser({
		email: u.email,
		name: u.name,
		emailVerified: true,
		role: u.role,
		banned: 'banned' in u ? u.banned : false,
		banReason: 'banReason' in u ? u.banReason : null,
		mustChangePassword: 'mustChangePassword' in u ? u.mustChangePassword : false,
	});
	await ctx.internalAdapter.linkAccount({
		userId: user.id,
		providerId: 'credential',
		accountId: user.id,
		password: hash,
	});
	created++;
	console.log(`  created ${u.email.padEnd(26)} ${u.role}`);
}

console.log(`\n${created} created, ${USERS.length - created} skipped.`);
console.log(`Password for every seeded user: ${SEED_PASSWORD}`);
