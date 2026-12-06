import type { MediaItem } from '@morgan-wrestling/ui/components/text-editor/media-context';
import { Button } from '@morgan-wrestling/ui/components/ui/button';
import { Input } from '@morgan-wrestling/ui/components/ui/input';
import { toast } from '@morgan-wrestling/ui/components/ui/toast';
import { CheckIcon, CopyIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { formatBytes } from './capacity-bar';

export function MediaCard({
	item,
	onSaveAlt,
	onDelete,
}: {
	item: MediaItem;
	onSaveAlt: (id: string, alt: string) => Promise<void>;
	onDelete: (item: MediaItem) => void;
}) {
	const [alt, setAlt] = useState(item.alt);
	const [saving, setSaving] = useState(false);
	const dirty = alt !== item.alt;

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(
				new URL(item.url, window.location.origin).toString(),
			);
			toast.add({ type: 'success', description: 'URL copied' });
		} catch {
			toast.add({ type: 'error', description: 'Could not copy URL' });
		}
	};

	const save = async () => {
		setSaving(true);
		try {
			await onSaveAlt(item.id, alt);
		} finally {
			setSaving(false);
		}
	};

	return (
		<li className='flex flex-col overflow-hidden rounded-md border border-foreground/10'>
			<div className='aspect-4/3 bg-muted'>
				<img
					src={item.url}
					alt={item.alt}
					loading='lazy'
					decoding='async'
					className='h-full w-full object-contain'
				/>
			</div>
			<div className='flex flex-col gap-2 p-3'>
				<div className='min-w-0'>
					<p className='truncate text-sm font-medium' title={item.filename}>
						{item.filename}
					</p>
					<p className='text-xs text-muted-foreground'>
						{item.width} x {item.height} - {formatBytes(item.size)}
					</p>
				</div>
				<form
					className='flex gap-2'
					onSubmit={(e) => {
						e.preventDefault();
						if (dirty) void save();
					}}
				>
					<Input
						value={alt}
						onChange={(e) => setAlt(e.target.value)}
						placeholder='Alt text'
						aria-label={`Alt text for ${item.filename}`}
					/>
					<Button
						type='submit'
						size='icon'
						variant='outline'
						disabled={!dirty || saving}
						aria-label='Save alt text'
					>
						<CheckIcon />
					</Button>
				</form>
				<div className='flex gap-2'>
					<Button
						type='button'
						variant='outline'
						size='sm'
						className='grow'
						onClick={copy}
					>
						<CopyIcon /> Copy URL
					</Button>
					<Button
						type='button'
						variant='destructive'
						size='sm'
						onClick={() => onDelete(item)}
						aria-label={`Delete ${item.filename}`}
					>
						<Trash2Icon />
					</Button>
				</div>
			</div>
		</li>
	);
}
