import { describe, expect, it } from 'vitest';
import { initials } from './initials';

describe('initials', () => {
	it('uses first and last word', () => {
		expect(initials('Ada Admin', 'a@x.io')).toBe('AA');
		expect(initials('Mary Jane Watson', 'a@x.io')).toBe('MW');
	});

	it('uses two letters for a single word', () => {
		expect(initials('Cher', 'a@x.io')).toBe('CH');
	});

	it('ignores words that do not start with a letter or digit', () => {
		expect(initials('Gus Guest (pending)', 'a@x.io')).toBe('GG');
		expect(initials('Ada - Admin', 'a@x.io')).toBe('AA');
	});

	it('handles non-latin names', () => {
		expect(initials('Émile Zola', 'a@x.io')).toBe('ÉZ');
	});

	it('falls back to the email, then a placeholder', () => {
		expect(initials('', 'zed@x.io')).toBe('Z');
		expect(initials('   ', 'zed@x.io')).toBe('Z');
		expect(initials(null, 'zed@x.io')).toBe('Z');
		expect(initials('', '')).toBe('?');
		expect(initials(undefined, undefined)).toBe('?');
	});
});
