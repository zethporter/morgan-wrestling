import { ROLE_NAMES } from '@morgan-wrestling/auth/permissions';
import { z } from 'zod';
import type { UsersPageParams } from './user-fns';

export const USERS_PAGE_SIZE = 20;

export const USER_SORT_COLUMNS = ['name', 'role', 'createdAt'] as const;
export type UserSortColumn = (typeof USER_SORT_COLUMNS)[number];

/**
 * URL state for the users screen. Every field is optional and `.catch`es to
 * "absent", so a hand-edited or stale link degrades to the default view, and
 * the default view keeps a clean `/users` URL (a `.default()` here would make
 * the router redirect to a URL spelling every default out).
 */
export const usersSearchSchema = z.object({
	page: z.number().int().min(1).optional().catch(undefined),
	q: z.string().max(100).optional().catch(undefined),
	by: z.enum(['email', 'name']).optional().catch(undefined),
	// The server filters on one field at a time; the UI sets at most one of these.
	role: z.enum(ROLE_NAMES).optional().catch(undefined),
	status: z.enum(['active', 'banned']).optional().catch(undefined),
	sort: z.enum(USER_SORT_COLUMNS).optional().catch(undefined),
	dir: z.enum(['asc', 'desc']).optional().catch(undefined),
});
export type UsersSearchInput = z.output<typeof usersSearchSchema>;

/** The URL state with every default applied; what the UI and query consume. */
export interface UsersSearch {
	page: number;
	q?: string;
	by: 'email' | 'name';
	role?: UsersSearchInput['role'];
	status?: UsersSearchInput['status'];
	sort: UserSortColumn;
	dir: 'asc' | 'desc';
}

export function resolveUsersSearch(input: UsersSearchInput): UsersSearch {
	return {
		page: input.page ?? 1,
		q: input.q,
		by: input.by ?? 'email',
		role: input.role,
		status: input.status,
		sort: input.sort ?? 'createdAt',
		dir: input.dir ?? 'desc',
	};
}

/** Single source for the query key, so the loader and component share a cache entry. */
export function toUsersQuery(input: UsersSearchInput): UsersPageParams {
	const search = resolveUsersSearch(input);
	return {
		page: search.page,
		pageSize: USERS_PAGE_SIZE,
		search: search.q?.trim() || undefined,
		searchBy: search.by,
		role: search.role,
		status: search.status,
		sortBy: search.sort,
		sortDirection: search.dir,
	};
}
