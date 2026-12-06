import type { BetterAuthUser } from '@morgan-wrestling/auth/lib/auth';
import { Badge } from '@morgan-wrestling/ui/components/ui/badge';
import { KeyRoundIcon } from 'lucide-react';

// Fixed to UTC: the server renders in UTC and the browser in local time, so a
// local-time format makes late-evening dates differ and breaks hydration.
const dateFormat = new Intl.DateTimeFormat('en-US', {
	timeZone: 'UTC',
	year: 'numeric',
	month: 'short',
	day: 'numeric',
});

export const formatDate = (value: Date | string | number | null | undefined) =>
	value ? dateFormat.format(new Date(value)) : '—';

export type UserStatus =
	| { kind: 'active' }
	| { kind: 'disabled'; reason: string | null }
	| { kind: 'suspended'; until: Date; reason: string | null };

/**
 * An expired ban counts as active: Better Auth clears it lazily at the user's
 * next sign-in, so the row can still say `banned` after the expiry passes.
 */
export function getUserStatus(
	user: Pick<BetterAuthUser, 'banned' | 'banExpires' | 'banReason'>,
	now = new Date(),
): UserStatus {
	if (!user.banned) return { kind: 'active' };
	const reason = user.banReason ?? null;
	if (!user.banExpires) return { kind: 'disabled', reason };
	const until = new Date(user.banExpires);
	return until > now
		? { kind: 'suspended', until, reason }
		: { kind: 'active' };
}

export function UserStatusBadges({
	user,
}: {
	user: Pick<
		BetterAuthUser,
		'banned' | 'banExpires' | 'banReason' | 'mustChangePassword'
	>;
}) {
	const status = getUserStatus(user);
	return (
		<div className='flex flex-wrap items-center gap-1'>
			{status.kind === 'active' && (
				<Badge variant='outline'>
					<span aria-hidden className='size-1.5 rounded-full bg-emerald-500' />
					Active
				</Badge>
			)}
			{status.kind === 'disabled' && (
				<Badge variant='destructive' title={status.reason ?? undefined}>
					Disabled
				</Badge>
			)}
			{status.kind === 'suspended' && (
				<Badge variant='destructive' title={status.reason ?? undefined}>
					Suspended until {formatDate(status.until)}
				</Badge>
			)}
			{user.mustChangePassword && (
				<Badge variant='secondary'>
					<KeyRoundIcon />
					Must change password
				</Badge>
			)}
		</div>
	);
}
