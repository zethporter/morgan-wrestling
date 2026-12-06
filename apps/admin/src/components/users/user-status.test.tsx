import { describe, expect, it } from 'vitest';
import { formatDate, getUserStatus } from './user-status';

const NOW = new Date('2026-12-06T12:00:00Z');
const HOUR = 3_600_000;

describe('getUserStatus', () => {
	it('is active when not banned', () => {
		expect(
			getUserStatus({ banned: false, banExpires: null, banReason: null }, NOW),
		).toEqual({
			kind: 'active',
		});
		// A stale expiry on a non-banned user is irrelevant.
		expect(
			getUserStatus(
				{
					banned: false,
					banExpires: new Date(NOW.getTime() + HOUR),
					banReason: null,
				},
				NOW,
			),
		).toEqual({ kind: 'active' });
	});

	it('is disabled for a ban with no expiry, keeping the reason', () => {
		expect(
			getUserStatus({ banned: true, banExpires: null, banReason: 'spam' }, NOW),
		).toEqual({
			kind: 'disabled',
			reason: 'spam',
		});
		expect(
			getUserStatus({ banned: true, banExpires: null, banReason: null }, NOW),
		).toEqual({
			kind: 'disabled',
			reason: null,
		});
	});

	it('is suspended while the expiry is in the future', () => {
		const until = new Date(NOW.getTime() + 5 * 24 * HOUR);
		expect(
			getUserStatus(
				{ banned: true, banExpires: until, banReason: 'cooling off' },
				NOW,
			),
		).toEqual({
			kind: 'suspended',
			until,
			reason: 'cooling off',
		});
	});

	it('treats an expired ban as active (Better Auth clears it lazily at next sign-in)', () => {
		expect(
			getUserStatus(
				{
					banned: true,
					banExpires: new Date(NOW.getTime() - HOUR),
					banReason: 'old',
				},
				NOW,
			),
		).toEqual({ kind: 'active' });
	});

	it('accepts serialized dates', () => {
		const iso = new Date(NOW.getTime() + HOUR).toISOString();
		const status = getUserStatus(
			{ banned: true, banExpires: iso as unknown as Date, banReason: null },
			NOW,
		);
		expect(status.kind).toBe('suspended');
	});
});

describe('formatDate', () => {
	it('formats in UTC so server and browser agree', () => {
		// 23:30 UTC on Dec 5 is already Dec 6 in many time zones.
		expect(formatDate('2026-12-05T23:30:00Z')).toBe('Dec 5, 2026');
		expect(formatDate(new Date('2026-12-06T00:30:00Z'))).toBe('Dec 6, 2026');
	});

	it('shows a dash for missing values', () => {
		expect(formatDate(null)).toBe('—');
		expect(formatDate(undefined)).toBe('—');
	});
});
