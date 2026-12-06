import { authClient } from '@morgan-wrestling/auth/lib/auth-client';
import { useTheme } from '@morgan-wrestling/ui/components/theme-provider';
import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from '@morgan-wrestling/ui/components/ui/avatar';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from '@morgan-wrestling/ui/components/ui/dropdown-menu';
import { useRouteContext, useRouter } from '@tanstack/react-router';
import {
	KeyRoundIcon,
	LogOutIcon,
	MonitorIcon,
	MoonStarIcon,
	SunIcon,
} from 'lucide-react';
import { initials } from '#/lib/initials';

export const UserMenu = () => {
	const router = useRouter();
	// Route context, not `useSession()`, so the avatar is right on first paint.
	const { user } = useRouteContext({ from: '/_protected' });
	const { theme, setTheme } = useTheme();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger>
				<Avatar>
					<AvatarImage src={user.image ?? ''} />
					<AvatarFallback>{initials(user.name, user.email)}</AvatarFallback>
				</Avatar>
			</DropdownMenuTrigger>
			<DropdownMenuContent>
				<DropdownMenuGroup>
					<DropdownMenuSub>
						<DropdownMenuSubTrigger>Theme</DropdownMenuSubTrigger>
						<DropdownMenuSubContent>
							<DropdownMenuItem
								data-active={theme === 'light'}
								onClick={() => setTheme('light')}
							>
								<SunIcon />
								Light
							</DropdownMenuItem>
							<DropdownMenuItem
								data-active={theme === 'dark'}
								onClick={() => setTheme('dark')}
							>
								<MoonStarIcon />
								Dark
							</DropdownMenuItem>
							<DropdownMenuItem
								data-active={theme === 'system'}
								onClick={() => setTheme('system')}
							>
								<MonitorIcon />
								System
							</DropdownMenuItem>
						</DropdownMenuSubContent>
					</DropdownMenuSub>
				</DropdownMenuGroup>
				<DropdownMenuGroup>
					<DropdownMenuItem
						onClick={() => router.navigate({ to: '/change-password' })}
					>
						<KeyRoundIcon /> Change password
					</DropdownMenuItem>
					<DropdownMenuItem
						onClick={async () => {
							await authClient.signOut({
								fetchOptions: {
									onSuccess: () => {
										router.navigate({ to: '/log-in' }); // redirect to login page
									},
								},
							});
						}}
					>
						<LogOutIcon /> Logout
					</DropdownMenuItem>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
};
