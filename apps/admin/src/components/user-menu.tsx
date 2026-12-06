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
import { useRouter } from '@tanstack/react-router';
import {
	KeyRoundIcon,
	LogOutIcon,
	MonitorIcon,
	MoonStarIcon,
	SunIcon,
} from 'lucide-react';

/** "Ada Admin" -> "AA"; falls back to the email's first letter, then "?". */
function initials(name?: string | null, email?: string | null) {
	const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
	if (words.length > 1) {
		return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
	}
	if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
	return (email?.[0] ?? '?').toUpperCase();
}

export const UserMenu = () => {
	const router = useRouter();
	const { data } = authClient.useSession();
	const { theme, setTheme } = useTheme();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger>
				<Avatar>
					<AvatarImage src={data?.user.image ?? ''} />
					<AvatarFallback>
						{initials(data?.user.name, data?.user.email)}
					</AvatarFallback>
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
