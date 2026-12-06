import { authClient } from '@morgan-wrestling/auth/lib/auth-client';
import {
	type PermissionRequest,
	toRole,
} from '@morgan-wrestling/auth/permissions';
import { redirect } from '@tanstack/react-router';

/**
 * For a route's `beforeLoad`: bounce to the dashboard when the signed-in user's
 * role can't use the section, instead of letting its loaders fail into the
 * generic "Something went wrong" screen (which also has no sidebar to escape
 * through). Pass `context.user.role` from the `_protected` route.
 *
 * Navigation polish only. It resolves locally against the shared access
 * control, so it can be stale for a moment after a role change; the server fns
 * behind each page call `requirePermission` and are what actually enforce this.
 */
export function redirectUnlessAllowed(
	role: string | null | undefined,
	permissions: PermissionRequest,
) {
	const allowed = authClient.admin.checkRolePermission({
		role: toRole(role),
		permissions,
	});
	if (!allowed) {
		throw redirect({ to: '/' });
	}
}
