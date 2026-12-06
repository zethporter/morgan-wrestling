import { describe, expect, test } from 'bun:test';
import { assertLoopback, childEnv, DEV_TOKEN, dbUrl } from './local-db';

describe('assertLoopback', () => {
	test('accepts plain-http loopback URLs', () => {
		expect(assertLoopback('http://127.0.0.1:8081', 'x')).toBe('http://127.0.0.1:8081');
		expect(assertLoopback('http://localhost:8080', 'x')).toBe('http://localhost:8080');
	});

	test('refuses remote and look-alike hosts', () => {
		for (const url of [
			'libsql://my-db-org.turso.io',
			'https://my-db-org.turso.io',
			'http://evil.com',
			'http://127.0.0.1.evil.com',
			'http://localhost.evil.com',
			'http://169.254.169.254',
			'http://0.0.0.0:8080',
		]) {
			expect(() => assertLoopback(url, 'x')).toThrow(/Refusing to run/);
		}
	});

	test('refuses https even on loopback (the local servers are plain http)', () => {
		expect(() => assertLoopback('https://127.0.0.1', 'x')).toThrow(/Refusing/);
	});

	test('refuses missing and malformed values, naming the variable', () => {
		expect(() => assertLoopback(undefined, 'MY_VAR')).toThrow('MY_VAR is not set');
		expect(() => assertLoopback('', 'MY_VAR')).toThrow('MY_VAR is not set');
		expect(() => assertLoopback('not a url', 'MY_VAR')).toThrow('MY_VAR is not a valid URL');
	});
});

describe('childEnv', () => {
	test('gives each package only its own database pair, always loopback', () => {
		const auth = childEnv('auth');
		expect(auth.TURSO_BETTER_AUTH_CONNECTION_URL).toBe(dbUrl('auth'));
		expect(auth.TURSO_BETTER_AUTH_TOKEN).toBe(DEV_TOKEN);
		expect(auth.TURSO_CONNECTION_URL).toBeUndefined();

		const app = childEnv('app');
		expect(app.TURSO_CONNECTION_URL).toBe(dbUrl('app'));
		expect(app.TURSO_TOKEN).toBe(DEV_TOKEN);
		expect(app.TURSO_BETTER_AUTH_CONNECTION_URL).toBeUndefined();
	});

	test('does not inherit production credentials from the caller', () => {
		const saved = { ...process.env };
		process.env.TURSO_CONNECTION_URL = 'libsql://prod.turso.io';
		process.env.TURSO_TOKEN = 'prod-secret';
		process.env.TURSO_BETTER_AUTH_CONNECTION_URL = 'libsql://prod-auth.turso.io';
		process.env.TURSO_BETTER_AUTH_TOKEN = 'prod-auth-secret';
		try {
			for (const name of ['auth', 'app'] as const) {
				const dump = JSON.stringify(childEnv(name));
				for (const leaked of ['prod.turso.io', 'prod-auth.turso.io', 'prod-secret', 'prod-auth-secret']) {
					expect(dump).not.toContain(leaked);
				}
			}
		} finally {
			process.env = saved;
		}
	});
});
