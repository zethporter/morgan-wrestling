import { authClient } from '@morgan-wrestling/auth/lib/auth-client';
import { toRole } from '@morgan-wrestling/auth/permissions';

/**
 * What the signed-in viewer may do to other users. Cosmetic only: it hides and
 * disables controls, while every server fn re-checks via `requirePermission`.
 */
export interface ViewerCan {
	create: boolean;
	setRole: boolean;
	ban: boolean;
	setPassword: boolean;
	revokeSessions: boolean;
	remove: boolean;
}

export function viewerCapabilities(role: string | null | undefined): ViewerCan {
	const r = toRole(role);
	const can = (
		permissions: Parameters<
			typeof authClient.admin.checkRolePermission
		>[0]['permissions'],
	) => authClient.admin.checkRolePermission({ role: r, permissions });
	return {
		create: can({ user: ['create'] }),
		setRole: can({ user: ['set-role'] }),
		ban: can({ user: ['ban'] }),
		setPassword: can({ user: ['set-password'] }),
		revokeSessions: can({ session: ['list', 'revoke'] }),
		remove: can({ user: ['delete'] }),
	};
}
