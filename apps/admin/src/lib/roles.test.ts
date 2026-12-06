import { toRole } from '@morgan-wrestling/auth/permissions';
import { describe, expect, it } from 'vitest';

describe('toRole', () => {
	it('returns a known role as-is', () => {
		expect(toRole('manager')).toBe('manager');
		expect(toRole('guest')).toBe('guest');
	});

	it('falls back to user for empty, null and unknown values', () => {
		expect(toRole(null)).toBe('user');
		expect(toRole(undefined)).toBe('user');
		expect(toRole('')).toBe('user');
		expect(toRole('wizard')).toBe('user');
	});

	it('resolves comma-joined roles to the most privileged one', () => {
		// The admin plugin stores several roles comma-joined; a naive lookup of
		// the whole string used to demote `admin,coach` to `user`.
		expect(toRole('admin,coach')).toBe('admin');
		expect(toRole('coach,admin')).toBe('admin');
		expect(toRole('contributor,coach')).toBe('coach');
	});

	it('tolerates whitespace and ignores unknown entries', () => {
		expect(toRole(' coach , contributor ')).toBe('coach');
		expect(toRole('wizard,contributor')).toBe('contributor');
		expect(toRole('wizard,sorcerer')).toBe('user');
	});
});
