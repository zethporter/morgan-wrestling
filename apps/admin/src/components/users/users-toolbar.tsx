import { ROLE_NAMES } from '@morgan-wrestling/auth/permissions';
import { Input } from '@morgan-wrestling/ui/components/ui/input';
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectTrigger,
	SelectValue,
} from '@morgan-wrestling/ui/components/ui/select';
import { SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UsersSearch } from '#/lib/users-search';

const ALL = 'all';

const filterValue = (s: Pick<UsersSearch, 'role' | 'status'>) =>
	s.role ? `role:${s.role}` : s.status ? `status:${s.status}` : ALL;

const filterLabel = (value: string) => {
	if (value === ALL) return 'All users';
	const [kind, v] = value.split(':');
	if (kind === 'status')
		return v === 'banned' ? 'Disabled / suspended' : 'Active';
	return `Role: ${v}`;
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function UsersToolbar({
	search,
	onChange,
}: {
	search: UsersSearch;
	onChange: (patch: Partial<UsersSearch>) => void;
}) {
	// Local state keeps typing instant; the URL (and so the query) updates after
	// a pause. Re-sync when the URL changes underneath us (back button, reset).
	const [text, setText] = useState(search.q ?? '');
	useEffect(() => setText(search.q ?? ''), [search.q]);
	useEffect(() => {
		const next = text.trim() || undefined;
		if (next === (search.q?.trim() || undefined)) return;
		const t = setTimeout(() => onChange({ q: next }), 300);
		return () => clearTimeout(t);
	}, [text, search.q, onChange]);

	return (
		<div className='flex flex-col gap-2 sm:flex-row sm:items-center'>
			<div className='relative flex-1 sm:max-w-sm'>
				<SearchIcon
					aria-hidden
					className='pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground'
				/>
				<Input
					type='search'
					value={text}
					onChange={(e) => setText(e.target.value)}
					placeholder={`Search by ${search.by}`}
					aria-label={`Search users by ${search.by}`}
					className='pl-8'
				/>
			</div>
			<Select
				value={search.by}
				onValueChange={(by) => by && onChange({ by: by as UsersSearch['by'] })}
			>
				<SelectTrigger aria-label='Search field' className='sm:w-28'>
					<SelectValue>{(v: string) => capitalize(v)}</SelectValue>
				</SelectTrigger>
				<SelectContent>
					<SelectItem value='email'>Email</SelectItem>
					<SelectItem value='name'>Name</SelectItem>
				</SelectContent>
			</Select>
			<Select
				value={filterValue(search)}
				onValueChange={(value) => {
					if (!value) return;
					if (value === ALL)
						return onChange({ role: undefined, status: undefined });
					const [kind, v] = value.split(':');
					// One filter at a time: setting one clears the other.
					onChange(
						kind === 'role'
							? { role: v as UsersSearch['role'], status: undefined }
							: { status: v as UsersSearch['status'], role: undefined },
					);
				}}
			>
				<SelectTrigger aria-label='Filter users' className='sm:w-52'>
					<SelectValue>{(v: string) => filterLabel(v)}</SelectValue>
				</SelectTrigger>
				<SelectContent>
					<SelectItem value={ALL}>All users</SelectItem>
					<SelectGroup>
						<SelectLabel>Status</SelectLabel>
						<SelectItem value='status:active'>Active</SelectItem>
						<SelectItem value='status:banned'>Disabled / suspended</SelectItem>
					</SelectGroup>
					<SelectGroup>
						<SelectLabel>Role</SelectLabel>
						{ROLE_NAMES.map((role) => (
							<SelectItem key={role} value={`role:${role}`}>
								{capitalize(role)}
							</SelectItem>
						))}
					</SelectGroup>
				</SelectContent>
			</Select>
		</div>
	);
}
