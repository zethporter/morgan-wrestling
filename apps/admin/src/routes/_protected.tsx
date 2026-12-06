import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { getSession } from '#/lib/auth-fns.ts';

export const Route = createFileRoute('/_protected')({
	beforeLoad: async ({ location }) => {
		const session = await getSession();

		if (!session) {
			throw redirect({
				to: '/log-in',
				search: { redirect: location.href },
			});
		}

		// An admin set a temporary password for this account: nothing else is
		// reachable until the user picks their own.
		if (session.user.mustChangePassword) {
			throw redirect({ to: '/change-password' });
		}

		return { user: session.user };
	},
	component: () => <Outlet />,
});
