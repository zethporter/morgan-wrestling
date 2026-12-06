import type { BetterAuthUser } from '@morgan-wrestling/auth/lib/auth';
import { type Role, toRole } from '@morgan-wrestling/auth/permissions';
import { Button } from '@morgan-wrestling/ui/components/ui/button';
import { Input } from '@morgan-wrestling/ui/components/ui/input';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@morgan-wrestling/ui/components/ui/select';
import { Skeleton } from '@morgan-wrestling/ui/components/ui/skeleton';
import { Textarea } from '@morgan-wrestling/ui/components/ui/textarea';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import {
	BanIcon,
	LogOutIcon,
	MonitorSmartphoneIcon,
	RotateCcwIcon,
	ShieldCheckIcon,
	TrashIcon,
} from 'lucide-react';
import { useId, useState } from 'react';
import { userDetailQueryOptions } from '#/lib/auth-opts';
import {
	banUserFn,
	forcePasswordResetFn,
	removeUserFn,
	revokeAllSessionsFn,
	revokeSessionFn,
	setUserRoleFn,
	type UserSessionSummary,
	unbanUserFn,
} from '#/lib/user-fns';
import { ConfirmAction } from './confirm-action';
import { RoleSelect } from './role-select';
import { useUserAction } from './use-user-action';
import { formatDate, getUserStatus } from './user-status';
import type { ViewerCan } from './viewer';

type Row = BetterAuthUser;

export interface TabProps {
	user: Row;
	isSelf: boolean;
	can: ViewerCan;
	/** A freshly generated temporary password to show once (lifted to the dialog). */
	onTempPassword: (password: string) => void;
	onClose: () => void;
}

const Section = ({
	title,
	description,
	children,
}: {
	title: string;
	description?: string;
	children: React.ReactNode;
}) => (
	<section className='flex flex-col gap-3 rounded-lg border p-4'>
		<div>
			<h3 className='font-medium'>{title}</h3>
			{description && (
				<p className='text-xs text-muted-foreground'>{description}</p>
			)}
		</div>
		{children}
	</section>
);

const SelfNote = ({ children }: { children: React.ReactNode }) => (
	<p className='text-xs text-muted-foreground'>{children}</p>
);

const dateTime = (d: Date | string) => new Date(d).toLocaleString();

export function OverviewTab({ user, isSelf, can }: TabProps) {
	const current = toRole(user.role);
	const [role, setRole] = useState<Role>(current);
	const roleId = useId();
	const hasMultipleRoles = (user.role ?? '').includes(',');

	const setUserRole = useUserAction(useServerFn(setUserRoleFn), {
		loading: 'Updating role…',
		success: 'Role updated',
		error: 'Could not update role',
	});

	const locked = isSelf || !can.setRole;

	return (
		<div className='flex flex-col gap-4'>
			<Section title='Account'>
				<dl className='grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm'>
					<dt className='text-muted-foreground'>Email</dt>
					<dd>
						{user.email}{' '}
						<span className='text-xs text-muted-foreground'>
							({user.emailVerified ? 'verified' : 'unverified'})
						</span>
					</dd>
					<dt className='text-muted-foreground'>Created</dt>
					<dd>{formatDate(user.createdAt)}</dd>
					<dt className='text-muted-foreground'>Two-factor</dt>
					<dd className='flex items-center gap-1'>
						{user.twoFactorEnabled ? (
							<>
								<ShieldCheckIcon className='size-4 text-emerald-600' /> On
							</>
						) : (
							'Off'
						)}
					</dd>
					<dt className='text-muted-foreground'>ID</dt>
					<dd className='font-mono text-xs'>{user.id}</dd>
				</dl>
			</Section>

			<Section
				title='Role'
				description='Controls what this person can see and change.'
			>
				<div className='flex flex-col gap-2 sm:flex-row sm:items-center'>
					<div className='sm:w-72'>
						<RoleSelect
							id={roleId}
							value={role}
							onChange={setRole}
							disabled={locked}
						/>
					</div>
					<Button
						type='button'
						size='sm'
						disabled={locked || role === current || setUserRole.isPending}
						onClick={() => setUserRole.mutate({ id: user.id, role })}
					>
						Save role
					</Button>
				</div>
				{hasMultipleRoles && (
					<SelfNote>
						This account holds several roles ({user.role}). Saving replaces them
						with the one selected.
					</SelfNote>
				)}
				{isSelf && <SelfNote>You can't change your own role.</SelfNote>}
				{!isSelf && !can.setRole && (
					<SelfNote>You don't have permission to change roles.</SelfNote>
				)}
			</Section>
		</div>
	);
}

function describeAgent(ua: string | null) {
	if (!ua) return 'Unknown device';
	const browser = /Edg\//.test(ua)
		? 'Edge'
		: /Firefox\//.test(ua)
			? 'Firefox'
			: /Chrome\//.test(ua)
				? 'Chrome'
				: /Safari\//.test(ua)
					? 'Safari'
					: 'Browser';
	const os = /Windows/.test(ua)
		? 'Windows'
		: /Android/.test(ua)
			? 'Android'
			: /iPhone|iPad/.test(ua)
				? 'iOS'
				: /Mac OS X/.test(ua)
					? 'macOS'
					: /Linux/.test(ua)
						? 'Linux'
						: '';
	return os ? `${browser} on ${os}` : browser;
}

export function SecurityTab({ user, isSelf, can, onTempPassword }: TabProps) {
	const detail = useQuery({
		...userDetailQueryOptions(user.id),
		enabled: can.revokeSessions,
	});
	const sessions: Array<UserSessionSummary> = detail.data?.sessions ?? [];

	const revokeOne = useUserAction(useServerFn(revokeSessionFn), {
		loading: 'Signing out device…',
		success: 'Session revoked',
		error: 'Could not revoke session',
	});
	const revokeAll = useUserAction(useServerFn(revokeAllSessionsFn), {
		loading: 'Signing out everywhere…',
		success: 'All sessions revoked',
		error: 'Could not revoke sessions',
	});
	const forceReset = useUserAction(
		useServerFn(forcePasswordResetFn),
		{
			loading: 'Resetting password…',
			success: 'Password reset. Share the temporary password.',
			error: 'Could not reset password',
		},
		(result) => onTempPassword(result.tempPassword),
	);

	return (
		<div className='flex flex-col gap-4'>
			<Section
				title='Force password reset'
				description='Sets a temporary password, signs them out everywhere, and requires a new password at their next sign-in.'
			>
				<div>
					<ConfirmAction
						label='Force password reset'
						icon={<RotateCcwIcon />}
						title={`Reset password for ${user.name}?`}
						description='They will be signed out of every device immediately. You will get a temporary password to share with them, and they must change it when they sign in.'
						confirmLabel='Reset password'
						disabled={isSelf || !can.setPassword}
						pending={forceReset.isPending}
						onConfirm={() => forceReset.mutate({ id: user.id })}
					/>
				</div>
				{isSelf && (
					<SelfNote>
						You can't force a reset on your own account. Use Change password
						from the user menu.
					</SelfNote>
				)}
				{!isSelf && !can.setPassword && (
					<SelfNote>You don't have permission to reset passwords.</SelfNote>
				)}
			</Section>

			<Section
				title='Active sessions'
				description='Devices currently signed in to this account.'
			>
				{!can.revokeSessions ? (
					<SelfNote>
						You don't have permission to view or revoke sessions.
					</SelfNote>
				) : detail.isPending ? (
					<div className='flex flex-col gap-2'>
						<Skeleton className='h-10 w-full' />
						<Skeleton className='h-10 w-full' />
					</div>
				) : detail.isError ? (
					<SelfNote>Could not load sessions: {detail.error.message}</SelfNote>
				) : sessions.length === 0 ? (
					<SelfNote>No active sessions.</SelfNote>
				) : (
					<ul className='flex flex-col divide-y rounded-md border'>
						{sessions.map((s) => (
							<li
								key={s.id}
								className='flex items-center justify-between gap-3 p-2.5'
							>
								<div className='flex min-w-0 items-center gap-2.5'>
									<MonitorSmartphoneIcon className='size-4 shrink-0 text-muted-foreground' />
									<div className='min-w-0'>
										<div className='truncate text-sm'>
											{describeAgent(s.userAgent)}
											{s.ipAddress && (
												<span className='text-muted-foreground'>
													{' '}
													· {s.ipAddress}
												</span>
											)}
										</div>
										<div className='text-xs text-muted-foreground'>
											Signed in {dateTime(s.createdAt)}
										</div>
									</div>
								</div>
								<Button
									type='button'
									variant='ghost'
									size='xs'
									disabled={isSelf || revokeOne.isPending}
									onClick={() =>
										revokeOne.mutate({ userId: user.id, sessionId: s.id })
									}
								>
									Revoke
								</Button>
							</li>
						))}
					</ul>
				)}
				{can.revokeSessions && sessions.length > 0 && (
					<div>
						<ConfirmAction
							label='Revoke all sessions'
							icon={<LogOutIcon />}
							title={`Sign ${user.name} out everywhere?`}
							description='Every device is signed out immediately. They can sign back in with their current password.'
							confirmLabel='Revoke all'
							disabled={isSelf}
							pending={revokeAll.isPending}
							onConfirm={() => revokeAll.mutate({ id: user.id })}
						/>
					</div>
				)}
				{isSelf && (
					<SelfNote>You can't revoke your own sessions from here.</SelfNote>
				)}
			</Section>
		</div>
	);
}

const DURATIONS = [
	{ value: 'forever', label: 'Until restored (disable account)' },
	{ value: String(60 * 60 * 24), label: '1 day' },
	{ value: String(60 * 60 * 24 * 7), label: '7 days' },
	{ value: String(60 * 60 * 24 * 30), label: '30 days' },
	{ value: String(60 * 60 * 24 * 90), label: '90 days' },
] as const;

export function AccessTab({ user, isSelf, can }: TabProps) {
	const status = getUserStatus(user);
	const [reason, setReason] = useState('');
	const [duration, setDuration] = useState<string>('forever');
	const reasonId = useId();

	const ban = useUserAction(
		useServerFn(banUserFn),
		{
			loading: 'Updating access…',
			success: 'Access restricted',
			error: 'Could not restrict access',
		},
		() => setReason(''),
	);
	const unban = useUserAction(useServerFn(unbanUserFn), {
		loading: 'Restoring access…',
		success: 'Access restored',
		error: 'Could not restore access',
	});

	const locked = isSelf || !can.ban;
	const indefinite = duration === 'forever';

	return (
		<div className='flex flex-col gap-4'>
			{status.kind !== 'active' && (
				<Section
					title={
						status.kind === 'disabled'
							? 'Account disabled'
							: `Suspended until ${formatDate(status.until)}`
					}
					description='This person cannot sign in, and their sessions were ended.'
				>
					{status.reason && (
						<p className='text-sm'>
							<span className='text-muted-foreground'>Reason: </span>
							{status.reason}
						</p>
					)}
					<div>
						<ConfirmAction
							label='Restore access'
							icon={<RotateCcwIcon />}
							title={`Restore access for ${user.name}?`}
							description='They will be able to sign in again immediately.'
							confirmLabel='Restore access'
							disabled={locked}
							pending={unban.isPending}
							onConfirm={() => unban.mutate({ id: user.id })}
						/>
					</div>
				</Section>
			)}

			<Section
				title={
					status.kind === 'active' ? 'Disable or suspend' : 'Change restriction'
				}
				description='Blocks sign-in and signs them out everywhere. Nothing is deleted.'
			>
				<div className='flex flex-col gap-1.5'>
					<label htmlFor={reasonId} className='text-sm font-medium'>
						Reason{' '}
						<span className='font-normal text-muted-foreground'>
							(optional)
						</span>
					</label>
					<Textarea
						id={reasonId}
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						maxLength={500}
						placeholder='Shown to admins only'
						disabled={locked}
					/>
				</div>
				<div className='flex flex-col gap-1.5'>
					<span className='text-sm font-medium'>Duration</span>
					<Select
						value={duration}
						onValueChange={(v) => v && setDuration(v)}
						disabled={locked}
					>
						<SelectTrigger aria-label='Duration' className='w-full sm:w-72'>
							<SelectValue>
								{(v: string) =>
									DURATIONS.find((d) => d.value === v)?.label ?? v
								}
							</SelectValue>
						</SelectTrigger>
						<SelectContent>
							{DURATIONS.map((d) => (
								<SelectItem key={d.value} value={d.value}>
									{d.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div>
					<ConfirmAction
						label={indefinite ? 'Disable account' : 'Suspend account'}
						icon={<BanIcon />}
						variant='destructive'
						title={`${indefinite ? 'Disable' : 'Suspend'} ${user.name}?`}
						description='They are signed out of every device now and cannot sign in until access is restored or the suspension ends.'
						confirmLabel={indefinite ? 'Disable account' : 'Suspend account'}
						disabled={locked}
						pending={ban.isPending}
						onConfirm={() =>
							ban.mutate({
								id: user.id,
								reason: reason.trim() || undefined,
								expiresInSeconds: indefinite ? undefined : Number(duration),
							})
						}
					/>
				</div>
				{isSelf && <SelfNote>You can't restrict your own account.</SelfNote>}
				{!isSelf && !can.ban && (
					<SelfNote>You don't have permission to disable accounts.</SelfNote>
				)}
			</Section>
		</div>
	);
}

export function DangerTab({ user, isSelf, can, onClose }: TabProps) {
	const [typed, setTyped] = useState('');
	const confirmId = useId();
	const remove = useUserAction(
		useServerFn(removeUserFn),
		{
			loading: 'Deleting user…',
			success: 'User deleted',
			error: 'Could not delete user',
		},
		() => onClose(),
	);
	const matches = typed.trim().toLowerCase() === user.email.toLowerCase();
	const locked = isSelf || !can.remove;

	return (
		<Section
			title='Delete user'
			description='Permanently removes this account, its sign-in methods and its sessions. This cannot be undone. Disabling the account is usually what you want instead.'
		>
			<div className='flex flex-col gap-1.5'>
				<label htmlFor={confirmId} className='text-sm font-medium'>
					Type <span className='font-mono'>{user.email}</span> to confirm
				</label>
				<Input
					id={confirmId}
					value={typed}
					onChange={(e) => setTyped(e.target.value)}
					autoComplete='off'
					disabled={locked}
				/>
			</div>
			<div>
				<Button
					type='button'
					variant='destructive'
					size='sm'
					disabled={locked || !matches || remove.isPending}
					onClick={() => remove.mutate({ id: user.id })}
				>
					<TrashIcon />
					Delete user
				</Button>
			</div>
			{isSelf && <SelfNote>You can't delete your own account.</SelfNote>}
		</Section>
	);
}
