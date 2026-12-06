import {
	AuthError,
	type BetterAuthUser,
	getAuth,
} from '@morgan-wrestling/auth/lib/auth';
import { ROLE_NAMES } from '@morgan-wrestling/auth/permissions';
import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requirePermission, throwAsResponse } from './auth-fns';

/**
 * Server functions behind the users screen and the manage-user dialog.
 *
 * Every handler calls `requirePermission` first (UI gating is cosmetic), runs
 * the self-action guard where it applies, and reports failures through
 * `throwAsResponse`.
 *
 * Last-admin protection: only `admin` holds the `user`/`session` management
 * permissions, and `assertNotSelf` stops an admin from demoting, banning or
 * deleting themselves. Any admin acting on another admin therefore leaves at
 * least themselves as an active admin, so a separate "last admin" count is not
 * needed. If another role is ever granted these permissions, revisit this.
 */

type Auth = ReturnType<typeof getAuth>;

const roleSchema = z.enum(ROLE_NAMES);
const userIdSchema = z.object({ id: z.string().min(1) });

/** Unambiguous alphabet (no 0/O, 1/l/I) so a password read aloud survives. */
const TEMP_PASSWORD_ALPHABET =
	'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

const generateTempPassword = createServerOnlyFn((length = 20) => {
	const limit = 256 - (256 % TEMP_PASSWORD_ALPHABET.length);
	let out = '';
	while (out.length < length) {
		const bytes = crypto.getRandomValues(new Uint8Array(length));
		for (const byte of bytes) {
			// Rejection sampling keeps the distribution uniform.
			if (byte < limit && out.length < length) {
				out += TEMP_PASSWORD_ALPHABET[byte % TEMP_PASSWORD_ALPHABET.length];
			}
		}
	}
	return out;
});

const assertNotSelf = createServerOnlyFn(
	(actorId: string, targetId: string, action: string) => {
		if (actorId === targetId) {
			throw new AuthError(`You can't ${action} your own account`, 403);
		}
	},
);

/** Structured, secret-free audit line picked up by Workers logs. */
const audit = createServerOnlyFn(
	(
		actorId: string,
		action: string,
		targetId: string,
		detail?: Record<string, unknown>,
	) => {
		console.info(
			JSON.stringify({
				audit: 'user-admin',
				actorId,
				action,
				targetId,
				...detail,
			}),
		);
	},
);

/** Runs `fn`, routing any failure through `throwAsResponse`. */
type Guarded = <T>(
	permissions: Parameters<typeof requirePermission>[0],
	fn: (ctx: { auth: Auth; actorId: string; headers: Headers }) => Promise<T>,
) => Promise<T>;

// `createServerOnlyFn` erases generics, so restore the signature by hand or
// every handler's return type collapses to `any`.
const guarded: Guarded = createServerOnlyFn(
	async <T>(
		permissions: Parameters<typeof requirePermission>[0],
		fn: (ctx: { auth: Auth; actorId: string; headers: Headers }) => Promise<T>,
	): Promise<T> => {
		try {
			const session = await requirePermission(permissions);
			return await fn({
				auth: getAuth(),
				actorId: session.user.id,
				headers: getRequestHeaders(),
			});
		} catch (e) {
			return throwAsResponse(e);
		}
	},
) as Guarded;

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export const usersPageSchema = z.object({
	page: z.number().int().min(1).default(1),
	pageSize: z.number().int().min(1).max(50).default(10),
	search: z.string().trim().max(100).optional(),
	/** Which column `search` matches. */
	searchBy: z.enum(['email', 'name']).default('email'),
	role: roleSchema.optional(),
	status: z.enum(['active', 'banned']).optional(),
	sortBy: z.enum(['name', 'email', 'createdAt', 'role']).default('createdAt'),
	sortDirection: z.enum(['asc', 'desc']).default('desc'),
});
export type UsersPageParams = z.input<typeof usersPageSchema>;

export interface UsersPageData {
	users: Array<BetterAuthUser>;
	total: number;
	currentPage: number;
	pageSize: number;
	totalPages: number;
}

export const getUsersPage = createServerFn({ method: 'GET' })
	.validator(usersPageSchema)
	.handler(
		({ data }): Promise<UsersPageData> =>
			guarded({ user: ['list'] }, async ({ auth, headers }) => {
				// `listUsers` takes a single filter. Role wins over status when both
				// are set; the facelift UI can offer one at a time.
				const filter = data.role
					? ({
							filterField: 'role',
							filterValue: data.role,
							filterOperator: 'contains',
						} as const)
					: data.status
						? ({
								filterField: 'banned',
								filterValue: data.status === 'banned',
								filterOperator: 'eq',
							} as const)
						: {};

				const result = await auth.api.listUsers({
					query: {
						limit: data.pageSize,
						offset: (data.page - 1) * data.pageSize,
						sortBy: data.sortBy,
						sortDirection: data.sortDirection,
						...(data.search
							? {
									searchValue: data.search,
									searchField: data.searchBy,
									searchOperator: 'contains' as const,
								}
							: {}),
						...filter,
					},
					headers,
				});

				return {
					users: result.users,
					total: result.total,
					currentPage: data.page,
					pageSize: data.pageSize,
					totalPages: Math.max(1, Math.ceil(result.total / data.pageSize)),
				} satisfies UsersPageData;
			}),
	);

/** The fields of better-auth's session row that this file relies on. */
interface RawSession {
	id: string;
	token: string;
	createdAt: Date;
	expiresAt: Date;
	ipAddress?: string | null;
	userAgent?: string | null;
}

export interface UserSessionSummary {
	id: string;
	createdAt: Date;
	expiresAt: Date;
	ipAddress: string | null;
	userAgent: string | null;
}

/**
 * Sessions are summarised on purpose: `token` is a bearer credential and never
 * leaves the server. Revocation addresses a session by id (see
 * `revokeSessionFn`), and the token is looked up server-side.
 */
export const getUserDetail = createServerFn({ method: 'GET' })
	.validator(userIdSchema)
	.handler(({ data }) =>
		guarded(
			{ user: ['get', 'list'], session: ['list'] },
			async ({ auth, headers }) => {
				const result = (await auth.api.listUserSessions({
					body: { userId: data.id },
					headers,
				})) as { sessions: Array<RawSession> };
				const sessions: Array<UserSessionSummary> = result.sessions.map(
					(s) => ({
						id: s.id,
						createdAt: s.createdAt,
						expiresAt: s.expiresAt,
						ipAddress: s.ipAddress ?? null,
						userAgent: s.userAgent ?? null,
					}),
				);
				return { sessions };
			},
		),
	);

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

const createUserSchema = z.object({
	email: z.email(),
	name: z.string().trim().min(1).max(100),
	role: roleSchema.default('user'),
});

/**
 * Creates an account with a generated temporary password and flags it for a
 * forced change. The temporary password is returned once and never stored in
 * plain text or logged.
 */
export const createUserFn = createServerFn({ method: 'POST' })
	.validator(createUserSchema)
	.handler(({ data }) =>
		guarded({ user: ['create'] }, async ({ auth, actorId, headers }) => {
			const tempPassword = generateTempPassword();
			const { user } = await auth.api.createUser({
				body: {
					email: data.email,
					name: data.name,
					password: tempPassword,
					role: data.role,
				},
				headers,
			});

			// `mustChangePassword` is `input: false`, so it can't ride along in the
			// request body; write it through the adapter instead.
			const ctx = await auth.$context;
			await ctx.internalAdapter.updateUser(user.id, {
				mustChangePassword: true,
			});

			audit(actorId, 'create', user.id, { role: data.role });
			return { userId: user.id, tempPassword };
		}),
	);

const setRoleSchema = z.object({ id: z.string().min(1), role: roleSchema });

export const setUserRoleFn = createServerFn({ method: 'POST' })
	.validator(setRoleSchema)
	.handler(({ data }) =>
		guarded({ user: ['set-role'] }, async ({ auth, actorId, headers }) => {
			assertNotSelf(actorId, data.id, 'change the role of');
			await auth.api.setRole({
				body: { userId: data.id, role: data.role },
				headers,
			});
			audit(actorId, 'set-role', data.id, { role: data.role });
			return { ok: true as const };
		}),
	);

const banSchema = z.object({
	id: z.string().min(1),
	reason: z.string().trim().max(500).optional(),
	/** Seconds from now; omit for an indefinite ban ("disable"). */
	expiresInSeconds: z
		.number()
		.int()
		.positive()
		.max(60 * 60 * 24 * 365 * 5)
		.optional(),
});

export const banUserFn = createServerFn({ method: 'POST' })
	.validator(banSchema)
	.handler(({ data }) =>
		guarded({ user: ['ban'] }, async ({ auth, actorId, headers }) => {
			assertNotSelf(actorId, data.id, 'ban');
			// Better Auth revokes the user's sessions as part of banning.
			await auth.api.banUser({
				body: {
					userId: data.id,
					banReason: data.reason,
					banExpiresIn: data.expiresInSeconds,
				},
				headers,
			});
			audit(actorId, 'ban', data.id, {
				expiresInSeconds: data.expiresInSeconds ?? null,
			});
			return { ok: true as const };
		}),
	);

export const unbanUserFn = createServerFn({ method: 'POST' })
	.validator(userIdSchema)
	.handler(({ data }) =>
		guarded({ user: ['ban'] }, async ({ auth, actorId, headers }) => {
			await auth.api.unbanUser({ body: { userId: data.id }, headers });
			audit(actorId, 'unban', data.id);
			return { ok: true as const };
		}),
	);

/**
 * Forces a password reset without email: sets a generated temporary password,
 * flags the account so sign-in lands on /change-password, and kills every
 * existing session. The temporary password is returned once.
 */
export const forcePasswordResetFn = createServerFn({ method: 'POST' })
	.validator(userIdSchema)
	.handler(({ data }) =>
		guarded(
			{ user: ['set-password'], session: ['revoke'] },
			async ({ auth, actorId, headers }) => {
				assertNotSelf(actorId, data.id, 'force a password reset on');
				const tempPassword = generateTempPassword();

				await auth.api.setUserPassword({
					body: { userId: data.id, newPassword: tempPassword },
					headers,
				});
				const ctx = await auth.$context;
				await ctx.internalAdapter.updateUser(data.id, {
					mustChangePassword: true,
				});
				await auth.api.revokeUserSessions({
					body: { userId: data.id },
					headers,
				});

				audit(actorId, 'force-password-reset', data.id);
				return { tempPassword };
			},
		),
	);

const revokeSessionSchema = z.object({
	userId: z.string().min(1),
	sessionId: z.string().min(1),
});

export const revokeSessionFn = createServerFn({ method: 'POST' })
	.validator(revokeSessionSchema)
	.handler(({ data }) =>
		guarded(
			{ session: ['list', 'revoke'] },
			async ({ auth, actorId, headers }) => {
				assertNotSelf(actorId, data.userId, 'revoke sessions for');
				// Resolve the token server-side, and only from this user's own
				// sessions, so a caller can't revoke an arbitrary session by id.
				const { sessions } = (await auth.api.listUserSessions({
					body: { userId: data.userId },
					headers,
				})) as { sessions: Array<RawSession> };
				const target = sessions.find((s) => s.id === data.sessionId);
				if (!target) {
					throw new AuthError('Session not found', 404);
				}
				await auth.api.revokeUserSession({
					body: { sessionToken: target.token },
					headers,
				});
				audit(actorId, 'revoke-session', data.userId);
				return { ok: true as const };
			},
		),
	);

export const revokeAllSessionsFn = createServerFn({ method: 'POST' })
	.validator(userIdSchema)
	.handler(({ data }) =>
		guarded({ session: ['revoke'] }, async ({ auth, actorId, headers }) => {
			assertNotSelf(actorId, data.id, 'revoke all sessions for');
			await auth.api.revokeUserSessions({
				body: { userId: data.id },
				headers,
			});
			audit(actorId, 'revoke-all-sessions', data.id);
			return { ok: true as const };
		}),
	);

export const removeUserFn = createServerFn({ method: 'POST' })
	.validator(userIdSchema)
	.handler(({ data }) =>
		guarded({ user: ['delete'] }, async ({ auth, actorId, headers }) => {
			assertNotSelf(actorId, data.id, 'delete');
			await auth.api.removeUser({ body: { userId: data.id }, headers });
			audit(actorId, 'remove', data.id);
			return { ok: true as const };
		}),
	);

// ---------------------------------------------------------------------------
// Self-service
// ---------------------------------------------------------------------------

const changePasswordSchema = z
	.object({
		currentPassword: z.string().min(1),
		newPassword: z.string().min(10).max(128),
	})
	.refine((v) => v.currentPassword !== v.newPassword, {
		message: 'New password must differ from the current one',
		path: ['newPassword'],
	});

/**
 * Lets the signed-in user change their own password (the target of the forced
 * reset redirect). Revokes their other sessions and clears the flag.
 */
export const changePasswordFn = createServerFn({ method: 'POST' })
	.validator(changePasswordSchema)
	.handler(async ({ data }) => {
		try {
			const auth = getAuth();
			const headers = getRequestHeaders();
			const session = await auth.api.getSession({ headers });
			if (!session) {
				throw new AuthError('User Not Authenticated', 401);
			}

			await auth.api.changePassword({
				body: {
					currentPassword: data.currentPassword,
					newPassword: data.newPassword,
					revokeOtherSessions: true,
				},
				headers,
			});

			const ctx = await auth.$context;
			await ctx.internalAdapter.updateUser(session.user.id, {
				mustChangePassword: false,
			});
			return { ok: true as const };
		} catch (e) {
			return throwAsResponse(e);
		}
	});
