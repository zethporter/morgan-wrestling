import { Button } from '@morgan-wrestling/ui/components/ui/button';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

export function UsersPagination({
	page,
	pageSize,
	total,
	totalPages,
	onPageChange,
}: {
	page: number;
	pageSize: number;
	total: number;
	totalPages: number;
	onPageChange: (page: number) => void;
}) {
	if (total === 0) return null;
	const first = (page - 1) * pageSize + 1;
	const last = Math.min(page * pageSize, total);

	return (
		<nav
			aria-label='Pagination'
			className='flex flex-col items-center justify-between gap-2 sm:flex-row'
		>
			<p className='text-sm text-muted-foreground' aria-live='polite'>
				Showing {first}–{last} of {total}
			</p>
			<div className='flex items-center gap-2'>
				<span className='text-sm text-muted-foreground'>
					Page {page} of {totalPages}
				</span>
				<Button
					variant='outline'
					size='sm'
					disabled={page <= 1}
					onClick={() => onPageChange(page - 1)}
				>
					<ChevronLeftIcon data-icon='inline-start' />
					Previous
				</Button>
				<Button
					variant='outline'
					size='sm'
					disabled={page >= totalPages}
					onClick={() => onPageChange(page + 1)}
				>
					Next
					<ChevronRightIcon data-icon='inline-end' />
				</Button>
			</div>
		</nav>
	);
}
