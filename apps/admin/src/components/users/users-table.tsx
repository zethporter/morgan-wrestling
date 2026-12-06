import type { BetterAuthUser } from '@morgan-wrestling/auth/lib/auth';
import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from '@morgan-wrestling/ui/components/ui/avatar';
import { Badge } from '@morgan-wrestling/ui/components/ui/badge';
import { Button } from '@morgan-wrestling/ui/components/ui/button';
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@morgan-wrestling/ui/components/ui/empty';
import { Skeleton } from '@morgan-wrestling/ui/components/ui/skeleton';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@morgan-wrestling/ui/components/ui/table';
import {
	ArrowDownIcon,
	ArrowUpDownIcon,
	ArrowUpIcon,
	ShieldCheckIcon,
	UsersRoundIcon,
} from 'lucide-react';
import { initials } from '#/lib/initials';
import type { UserSortColumn, UsersSearch } from '#/lib/users-search';
import { formatDate, UserStatusBadges } from './user-status';

type Row = BetterAuthUser;

function SortHead({
	column,
	label,
	search,
	onSort,
}: {
	column: UserSortColumn;
	label: string;
	search: Pick<UsersSearch, 'sort' | 'dir'>;
	onSort: (column: UserSortColumn) => void;
}) {
	const active = search.sort === column;
	const Icon = !active
		? ArrowUpDownIcon
		: search.dir === 'asc'
			? ArrowUpIcon
			: ArrowDownIcon;
	return (
		<TableHead
			aria-sort={
				active ? (search.dir === 'asc' ? 'ascending' : 'descending') : 'none'
			}
		>
			<Button
				variant='ghost'
				size='xs'
				className='-ml-2'
				onClick={() => onSort(column)}
			>
				{label}
				<Icon className={active ? undefined : 'opacity-40'} />
			</Button>
		</TableHead>
	);
}

function RoleBadges({ role }: { role: string | null | undefined }) {
	const roles = (role ?? 'user')
		.split(',')
		.map((r) => r.trim())
		.filter(Boolean);
	return (
		<div className='flex flex-wrap gap-1'>
			{roles.map((r) => (
				<Badge key={r} variant={r === 'admin' ? 'default' : 'secondary'}>
					{r}
				</Badge>
			))}
		</div>
	);
}

export function UsersTable({
	users,
	currentUserId,
	search,
	onSort,
	onManage,
	hasFilters,
	onClearFilters,
}: {
	users: Array<Row>;
	currentUserId: string;
	search: Pick<UsersSearch, 'sort' | 'dir'>;
	onSort: (column: UserSortColumn) => void;
	/** Opens the manage-user dialog. Hidden until the dialog exists. */
	onManage?: (user: Row) => void;
	hasFilters: boolean;
	onClearFilters: () => void;
}) {
	if (users.length === 0) {
		return (
			<Empty className='border-0'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<UsersRoundIcon />
					</EmptyMedia>
					<EmptyTitle>No users found</EmptyTitle>
					<EmptyDescription>
						{hasFilters
							? 'Nothing matches the current search or filter.'
							: 'There are no users yet.'}
					</EmptyDescription>
				</EmptyHeader>
				{hasFilters && (
					<Button variant='outline' size='sm' onClick={onClearFilters}>
						Clear search and filters
					</Button>
				)}
			</Empty>
		);
	}

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<SortHead
						column='name'
						label='User'
						search={search}
						onSort={onSort}
					/>
					<SortHead
						column='role'
						label='Role'
						search={search}
						onSort={onSort}
					/>
					<TableHead>Status</TableHead>
					<TableHead className='hidden md:table-cell'>2FA</TableHead>
					<SortHead
						column='createdAt'
						label='Created'
						search={search}
						onSort={onSort}
					/>
					{onManage && (
						<TableHead>
							<span className='sr-only'>Actions</span>
						</TableHead>
					)}
				</TableRow>
			</TableHeader>
			<TableBody>
				{users.map((user) => (
					<TableRow key={user.id}>
						<TableCell>
							<div className='flex items-center gap-3'>
								<Avatar>
									<AvatarImage src={user.image ?? ''} />
									<AvatarFallback>
										{initials(user.name, user.email)}
									</AvatarFallback>
								</Avatar>
								<div className='min-w-0'>
									<div className='flex items-center gap-1.5 font-medium'>
										<span className='truncate'>{user.name}</span>
										{user.id === currentUserId && (
											<Badge variant='outline'>You</Badge>
										)}
									</div>
									<div className='truncate text-xs text-muted-foreground'>
										{user.email}
									</div>
								</div>
							</div>
						</TableCell>
						<TableCell>
							<RoleBadges role={user.role} />
						</TableCell>
						<TableCell>
							<UserStatusBadges user={user} />
						</TableCell>
						<TableCell className='hidden md:table-cell'>
							{user.twoFactorEnabled ? (
								<span className='inline-flex items-center gap-1 text-xs'>
									<ShieldCheckIcon className='size-4 text-emerald-600' />
									On
								</span>
							) : (
								<span className='text-xs text-muted-foreground'>Off</span>
							)}
						</TableCell>
						<TableCell className='text-muted-foreground'>
							{formatDate(user.createdAt)}
						</TableCell>
						{onManage && (
							<TableCell className='text-right'>
								<Button
									variant='outline'
									size='xs'
									onClick={() => onManage(user)}
								>
									Manage
								</Button>
							</TableCell>
						)}
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}

export function UsersTableSkeleton({ rows = 8 }: { rows?: number }) {
	return (
		<div
			className='flex flex-col gap-3 p-4'
			role='status'
			aria-busy='true'
			aria-label='Loading users'
		>
			{Array.from({ length: rows }, (_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
				<div key={i} className='flex items-center gap-3'>
					<Skeleton className='size-8 rounded-full' />
					<div className='flex flex-1 flex-col gap-1.5'>
						<Skeleton className='h-4 w-40' />
						<Skeleton className='h-3 w-56' />
					</div>
					<Skeleton className='hidden h-5 w-16 sm:block' />
					<Skeleton className='hidden h-5 w-20 sm:block' />
				</div>
			))}
		</div>
	);
}
