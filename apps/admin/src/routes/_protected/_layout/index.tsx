import { authClient } from '@morgan-wrestling/auth/lib/auth-client';
import {
	type PermissionRequest,
	toRole,
} from '@morgan-wrestling/auth/permissions';
import { Badge } from '@morgan-wrestling/ui/components/ui/badge';
import {
	Card,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@morgan-wrestling/ui/components/ui/card';
import { createFileRoute, Link } from '@tanstack/react-router';
import {
	BlocksIcon,
	CalendarDaysIcon,
	HomeIcon,
	SquareKanbanIcon,
	UsersRoundIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

export const Route = createFileRoute('/_protected/_layout/')({
	component: Home,
});

const SECTIONS: ReadonlyArray<{
	to: '/home-page' | '/teams' | '/calendars' | '/users';
	label: string;
	description: string;
	icon: ReactNode;
	/** Same rule the sidebar uses; omitted means everyone signed in. */
	permissions?: PermissionRequest;
}> = [
	{
		to: '/home-page',
		label: 'Home Content',
		description: 'Edit the public home page and its quick links.',
		icon: <HomeIcon />,
	},
	{
		to: '/teams',
		label: 'Teams',
		description: 'Manage team pages and team quick links.',
		icon: <BlocksIcon />,
	},
	{
		to: '/calendars',
		label: 'Calendars',
		description: 'Manage calendars, event types and events.',
		icon: <CalendarDaysIcon />,
	},
	{
		to: '/users',
		label: 'Users',
		description: 'Add people, change roles, and manage access.',
		icon: <UsersRoundIcon />,
		permissions: { user: ['list'] },
	},
];

function Home() {
	const { user } = Route.useRouteContext();
	const role = toRole(user.role);
	const firstName = user.name.trim().split(/\s+/)[0] || user.email;

	// Cosmetic, like the sidebar: the routes and server fns enforce access.
	const visible = SECTIONS.filter(
		(s) =>
			!s.permissions ||
			authClient.admin.checkRolePermission({
				role,
				permissions: s.permissions,
			}),
	);

	return (
		<div className='flex h-full flex-col gap-6 overflow-auto p-4'>
			<div className='flex flex-col gap-1'>
				<h1 className='flex items-center gap-2 text-2xl font-bold'>
					<SquareKanbanIcon /> Dashboard
				</h1>
				<p className='flex items-center gap-2 text-muted-foreground'>
					Welcome back, {firstName}.
					<Badge variant={role === 'admin' ? 'default' : 'secondary'}>
						{role}
					</Badge>
				</p>
			</div>

			{role === 'guest' ? (
				<p className='max-w-prose text-sm text-muted-foreground'>
					Your account is waiting for approval. An administrator needs to give
					you a role before you can use any of these sections.
				</p>
			) : (
				<div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
					{visible.map((s) => (
						<Link
							key={s.to}
							to={s.to}
							className='rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
						>
							<Card className='h-full transition-colors hover:bg-muted/50'>
								<CardHeader>
									<CardTitle className='flex items-center gap-2'>
										{s.icon}
										{s.label}
									</CardTitle>
									<CardDescription>{s.description}</CardDescription>
								</CardHeader>
							</Card>
						</Link>
					))}
				</div>
			)}
		</div>
	);
}
