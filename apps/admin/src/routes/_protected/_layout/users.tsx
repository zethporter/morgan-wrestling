import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { UsersRoundIcon } from 'lucide-react';
import { useCallback } from 'react';
import { UsersPagination } from '#/components/users/users-pagination';
import { UsersTable, UsersTableSkeleton } from '#/components/users/users-table';
import { UsersToolbar } from '#/components/users/users-toolbar';
import { checkPermission } from '#/lib/auth-fns';
import { userPageQueryOptions } from '#/lib/auth-opts';
import {
	resolveUsersSearch,
	toUsersQuery,
	type UserSortColumn,
	type UsersSearch,
	usersSearchSchema,
} from '#/lib/users-search';

export const Route = createFileRoute('/_protected/_layout/users')({
	validateSearch: usersSearchSchema,
	// Anything in the URL that changes the result set must re-run the loader.
	loaderDeps: ({ search }) => search,
	beforeLoad: async () => {
		// `_protected` already established there is a session, so a failure here
		// is an authorization problem: bounce to the dashboard rather than log-in.
		const canManageUsers = await checkPermission({
			data: { user: ['list'] },
		});

		if (!canManageUsers) {
			throw redirect({ to: '/' });
		}
	},
	loader: async ({ context, deps }) => {
		const data = await context.queryClient.ensureQueryData(
			userPageQueryOptions(toUsersQuery(deps)),
		);

		// A stale link, or a filter that shrank the result set, can leave `page`
		// past the end. Land on the last page instead of an empty one.
		const page = deps.page ?? 1;
		if (page > data.totalPages) {
			throw redirect({
				to: '/users',
				search: {
					...deps,
					page: data.totalPages > 1 ? data.totalPages : undefined,
				},
				replace: true,
			});
		}
	},
	pendingComponent: UsersPending,
	component: RouteComponent,
});

function UsersHeader({ total }: { total?: number }) {
	return (
		<div className='flex items-baseline justify-between gap-2'>
			<h1 className='flex items-center gap-2 text-2xl font-bold'>
				<UsersRoundIcon />
				<span>Users</span>
			</h1>
			{total !== undefined && (
				<span className='text-sm text-muted-foreground'>
					{total} {total === 1 ? 'user' : 'users'}
				</span>
			)}
		</div>
	);
}

function UsersPending() {
	return (
		<div className='flex h-full flex-col gap-4 p-4'>
			<UsersHeader />
			<div className='grow overflow-auto rounded-md border border-foreground/10'>
				<UsersTableSkeleton />
			</div>
		</div>
	);
}

function RouteComponent() {
	const rawSearch = Route.useSearch();
	const search = resolveUsersSearch(rawSearch);
	const navigate = Route.useNavigate();
	const { user: currentUser } = Route.useRouteContext();
	const { data } = useSuspenseQuery(
		userPageQueryOptions(toUsersQuery(rawSearch)),
	);

	// Merge into the current search. Any change to the result set returns to
	// page 1 unless the caller names a page; page 1 is left out of the URL.
	const update = useCallback(
		({ page, ...patch }: Partial<UsersSearch>) =>
			navigate({
				search: (prev) => ({
					...prev,
					...patch,
					page: page && page > 1 ? page : undefined,
				}),
				replace: true,
			}),
		[navigate],
	);

	const onSort = (column: UserSortColumn) =>
		update({
			sort: column,
			// New column starts ascending (dates start newest-first); same column flips.
			dir:
				search.sort === column
					? search.dir === 'asc'
						? 'desc'
						: 'asc'
					: column === 'createdAt'
						? 'desc'
						: 'asc',
		});

	const hasFilters = Boolean(search.q || search.role || search.status);

	return (
		<div className='flex h-full flex-col gap-4 p-4'>
			<UsersHeader total={data.total} />
			<UsersToolbar search={search} onChange={update} />
			<div className='grow overflow-auto rounded-md border border-foreground/10'>
				<UsersTable
					users={data.users}
					currentUserId={currentUser.id}
					search={search}
					onSort={onSort}
					hasFilters={hasFilters}
					onClearFilters={() =>
						update({ q: undefined, role: undefined, status: undefined })
					}
				/>
			</div>
			<UsersPagination
				page={data.currentPage}
				pageSize={data.pageSize}
				total={data.total}
				totalPages={data.totalPages}
				onPageChange={(page) => update({ page })}
			/>
		</div>
	);
}
