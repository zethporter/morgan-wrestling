import { authClient } from '@morgan-wrestling/auth/lib/auth-client';
import {
	type PermissionRequest,
	toRole,
} from '@morgan-wrestling/auth/permissions';
import { Kbd } from '@morgan-wrestling/ui/components/ui/kbd';
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarRail,
	SidebarTrigger,
	useSidebar,
} from '@morgan-wrestling/ui/components/ui/sidebar';
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from '@morgan-wrestling/ui/components/ui/tooltip.js';
import { formatForDisplay, useHotkey } from '@tanstack/react-hotkeys';
import { Link, linkOptions, useRouteContext } from '@tanstack/react-router';
import {
	BlocksIcon,
	CalendarDaysIcon,
	HomeIcon,
	ImagesIcon,
	SquareKanbanIcon,
	UsersRoundIcon,
} from 'lucide-react';
import { UserMenu } from './user-menu';

// Declared outside `linkOptions`, which infers its argument as `const` and
// would otherwise make the action arrays readonly — `checkRolePermission`
// wants mutable ones. Each is the read permission the section's own server fns
// require, so a link only shows when the page behind it can load.
const MANAGE_USERS: PermissionRequest = { user: ['list'] };
const READ_SETTINGS: PermissionRequest = { setting: ['read'] };
const READ_TEAMS: PermissionRequest = { team: ['read'] };
const READ_CALENDARS: PermissionRequest = { calendar: ['read'] };

const MANAGE_MEDIA: PermissionRequest = { media: ['list'] };

const sidebarItems = linkOptions([
	{
		label: 'Dashboard',
		icon: <SquareKanbanIcon />,
		to: '/',
		activeProps: { 'data-active': true },
	},
	{
		label: 'Home Content',
		icon: <HomeIcon />,
		to: '/home-page',
		activeProps: { 'data-active': true },
		permissions: READ_SETTINGS,
	},
	{
		label: 'Teams',
		icon: <BlocksIcon />,
		to: '/teams',
		activeProps: { 'data-active': true },
		permissions: READ_TEAMS,
	},
	{
		label: 'Calendars',
		icon: <CalendarDaysIcon />,
		to: '/calendars',
		activeProps: { 'data-active': true },
		permissions: READ_CALENDARS,
	},
	{
		label: 'Images',
		icon: <ImagesIcon />,
		to: '/images',
		activeProps: { 'data-active': true },
		permissions: MANAGE_MEDIA,
	},
	{
		label: 'Users',
		icon: <UsersRoundIcon />,
		to: '/users',
		activeProps: { 'data-active': true },
		permissions: MANAGE_USERS,
	},
]);

const AppSidebarTrigger = () => {
	return (
		<Tooltip>
			<TooltipContent side='right'>
				Toggle Sidebar <Kbd>{formatForDisplay('Control+B')}</Kbd>
			</TooltipContent>
			<TooltipTrigger render={<SidebarTrigger />} />
		</Tooltip>
	);
};

export function AppSidebar() {
	const { toggleSidebar } = useSidebar();
	// From the route context, not `authClient.useSession()`: `_protected` already
	// loaded the user on the server, so the correct links render on first paint
	// instead of popping in after a client-side session fetch.
	const { user } = useRouteContext({ from: '/_protected' });
	useHotkey('Control+B', () => toggleSidebar(), {
		conflictBehavior: 'replace',
	});

	// Cosmetic only — `checkRolePermission` resolves locally against the shared
	// access control, so it costs no round trip, but the route's `beforeLoad`
	// and the server fns are what actually enforce this.
	const role = toRole(user.role);
	const visibleItems = sidebarItems.filter(
		(item) =>
			!('permissions' in item) ||
			authClient.admin.checkRolePermission({
				role,
				permissions: item.permissions,
			}),
	);

	return (
		<Sidebar variant='sidebar' collapsible='icon'>
			<SidebarHeader>
				<AppSidebarTrigger />
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupLabel>Manage</SidebarGroupLabel>
					<SidebarMenu>
						{visibleItems.map(({ to, label, icon, activeProps }) => (
							<SidebarMenuButton
								key={to}
								tooltip={label}
								render={
									<Link to={to} activeProps={activeProps}>
										{icon} {label}
									</Link>
								}
							/>
						))}
					</SidebarMenu>
				</SidebarGroup>
				<SidebarGroup />
			</SidebarContent>
			<SidebarFooter>
				<UserMenu />
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}
