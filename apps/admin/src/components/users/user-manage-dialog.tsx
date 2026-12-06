import type { BetterAuthUser } from '@morgan-wrestling/auth/lib/auth';
import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from '@morgan-wrestling/ui/components/ui/avatar';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '@morgan-wrestling/ui/components/ui/dialog';
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from '@morgan-wrestling/ui/components/ui/tabs';
import { useState } from 'react';
import { initials } from '#/lib/initials';
import {
	AccessTab,
	DangerTab,
	OverviewTab,
	SecurityTab,
	type TabProps,
} from './manage-tabs';
import { TempPasswordReveal } from './temp-password';
import { UserStatusBadges } from './user-status';
import type { ViewerCan } from './viewer';

export function UserManageDialog({
	user,
	viewerId,
	can,
	onOpenChange,
}: {
	/** The user being managed; `null` closes the dialog. */
	user: BetterAuthUser | null;
	viewerId: string;
	can: ViewerCan;
	onOpenChange: (open: boolean) => void;
}) {
	return (
		<Dialog open={user !== null} onOpenChange={onOpenChange}>
			<DialogContent className='sm:max-w-2xl'>
				{/* Keyed by id so tab, typed text and any revealed password reset
				    when a different user is opened. */}
				{user && (
					<ManageBody
						key={user.id}
						user={user}
						isSelf={user.id === viewerId}
						can={can}
						onClose={() => onOpenChange(false)}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}

function ManageBody({
	user,
	isSelf,
	can,
	onClose,
}: Omit<TabProps, 'onTempPassword'>) {
	const [tab, setTab] = useState('overview');
	const [tempPassword, setTempPassword] = useState<string | null>(null);

	const props: TabProps = {
		user,
		isSelf,
		can,
		onClose,
		onTempPassword: (password) => {
			setTempPassword(password);
			setTab('security');
		},
	};

	return (
		<>
			<DialogHeader className='flex-row items-center gap-3 text-left'>
				<Avatar size='lg'>
					<AvatarImage src={user.image ?? ''} />
					<AvatarFallback>{initials(user.name, user.email)}</AvatarFallback>
				</Avatar>
				<div className='min-w-0 grow'>
					<DialogTitle className='truncate text-lg'>{user.name}</DialogTitle>
					<DialogDescription className='truncate'>
						{user.email}
					</DialogDescription>
				</div>
				<UserStatusBadges user={user} />
			</DialogHeader>

			{tempPassword && (
				<TempPasswordReveal
					heading='Temporary password'
					password={tempPassword}
					onDismiss={() => setTempPassword(null)}
				/>
			)}

			<Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
				<TabsList>
					<TabsTrigger value='overview'>Overview</TabsTrigger>
					<TabsTrigger value='security'>Security</TabsTrigger>
					<TabsTrigger value='access'>Access</TabsTrigger>
					{can.remove && <TabsTrigger value='danger'>Danger zone</TabsTrigger>}
				</TabsList>
				<div className='max-h-[55vh] overflow-y-auto pt-2 pr-1'>
					<TabsContent value='overview'>
						<OverviewTab {...props} />
					</TabsContent>
					<TabsContent value='security'>
						<SecurityTab {...props} />
					</TabsContent>
					<TabsContent value='access'>
						<AccessTab {...props} />
					</TabsContent>
					{can.remove && (
						<TabsContent value='danger'>
							<DangerTab {...props} />
						</TabsContent>
					)}
				</div>
			</Tabs>
		</>
	);
}
