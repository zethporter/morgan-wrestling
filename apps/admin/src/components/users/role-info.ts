import type { Role } from '@morgan-wrestling/auth/permissions';

/** One-line summaries of `packages/auth/src/permissions.ts`, for pickers. */
export const ROLE_DESCRIPTIONS: Record<Role, string> = {
	admin: 'Full control, including managing users',
	manager: 'Full control of all site content',
	coach: 'Manages events, team pages and links',
	contributor: 'Adds and edits team pages and links',
	user: 'Read-only access',
	guest: 'No access (waiting for approval)',
};
