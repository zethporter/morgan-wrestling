import { describe, expect, it } from 'vitest';
import {
	resolveUsersSearch,
	toUsersQuery,
	USERS_PAGE_SIZE,
	usersSearchSchema,
} from './users-search';

const parse = (input: unknown) => usersSearchSchema.parse(input);

describe('usersSearchSchema', () => {
	it('keeps an empty URL empty, so the default view stays /users', () => {
		expect(parse({})).toEqual({});
	});

	it('accepts valid params', () => {
		expect(
			parse({
				page: 3,
				q: 'ada',
				by: 'name',
				role: 'coach',
				sort: 'name',
				dir: 'asc',
			}),
		).toEqual({
			page: 3,
			q: 'ada',
			by: 'name',
			role: 'coach',
			sort: 'name',
			dir: 'asc',
		});
	});

	it('drops invalid values instead of throwing', () => {
		const out = parse({
			page: 'abc',
			by: 'phone',
			role: 'wizard',
			status: 'maybe',
			sort: 'bogus',
			dir: 'sideways',
		});
		expect(out).toEqual({});
	});

	it('rejects non-positive and fractional pages', () => {
		expect(parse({ page: 0 }).page).toBeUndefined();
		expect(parse({ page: -2 }).page).toBeUndefined();
		expect(parse({ page: 1.5 }).page).toBeUndefined();
	});

	it('bounds the search text', () => {
		expect(parse({ q: 'x'.repeat(101) }).q).toBeUndefined();
	});
});

describe('resolveUsersSearch', () => {
	it('applies defaults', () => {
		expect(resolveUsersSearch({})).toEqual({
			page: 1,
			q: undefined,
			by: 'email',
			role: undefined,
			status: undefined,
			sort: 'createdAt',
			dir: 'desc',
		});
	});
});

describe('toUsersQuery', () => {
	it('produces one stable shape so loader and component share a cache key', () => {
		expect(toUsersQuery({})).toEqual(toUsersQuery({ page: 1, by: 'email' }));
	});

	it('maps URL names to server names and trims the search', () => {
		expect(
			toUsersQuery({
				page: 2,
				q: '  ada  ',
				by: 'name',
				status: 'banned',
				sort: 'role',
				dir: 'asc',
			}),
		).toEqual({
			page: 2,
			pageSize: USERS_PAGE_SIZE,
			search: 'ada',
			searchBy: 'name',
			role: undefined,
			status: 'banned',
			sortBy: 'role',
			sortDirection: 'asc',
		});
	});

	it('treats a blank search as no search', () => {
		expect(toUsersQuery({ q: '   ' }).search).toBeUndefined();
	});
});
