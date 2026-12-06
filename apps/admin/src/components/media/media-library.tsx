import type {
	MediaItem,
	MediaReference,
} from '@morgan-wrestling/ui/components/text-editor/media-context';
import { useMedia } from '@morgan-wrestling/ui/components/text-editor/media-context';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@morgan-wrestling/ui/components/ui/alert-dialog';
import { Button } from '@morgan-wrestling/ui/components/ui/button';
import { Skeleton } from '@morgan-wrestling/ui/components/ui/skeleton';
import { toast } from '@morgan-wrestling/ui/components/ui/toast';
import { cn } from '@morgan-wrestling/ui/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { ImagesIcon, UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { mediaQueryOptions } from '#/lib/media-opts';
import { CapacityBar } from './capacity-bar';
import { MediaCard } from './media-card';
import { resizeImage } from './resize-image';

type PendingDelete = { item: MediaItem; inUse: MediaReference[] | null };

const errorMessage = (e: unknown) =>
	e instanceof Error ? e.message : String(e);

export function MediaLibrary() {
	const api = useMedia();
	const { data, isPending, isError, error, refetch } =
		useQuery(mediaQueryOptions);
	const inputRef = useRef<HTMLInputElement>(null);
	const [dragging, setDragging] = useState(false);
	const [uploading, setUploading] = useState(false);
	const [pending, setPending] = useState<PendingDelete | null>(null);
	const [deleting, setDeleting] = useState(false);

	const atCap = !!data && data.usage.usedBytes >= data.usage.capBytes;

	const uploadFiles = async (files: FileList | File[]) => {
		if (!api || atCap) return;
		const images = Array.from(files).filter((f) => f.type.startsWith('image/'));
		if (images.length === 0) {
			toast.add({
				type: 'error',
				description: 'Only image files can be uploaded',
			});
			return;
		}
		setUploading(true);
		const toastId = toast.add({
			type: 'loading',
			description: `Uploading ${images.length} image${images.length > 1 ? 's' : ''}...`,
		});
		let ok = 0;
		const failures: string[] = [];
		for (const file of images) {
			try {
				const resized = await resizeImage(file);
				await api.upload(resized.file, {
					width: resized.width,
					height: resized.height,
				});
				ok++;
			} catch (e) {
				failures.push(`${file.name}: ${errorMessage(e)}`);
			}
		}
		setUploading(false);
		toast.add({
			id: toastId,
			type: failures.length ? 'error' : 'success',
			description: failures.length
				? failures.join('\n')
				: `Uploaded ${ok} image${ok > 1 ? 's' : ''}`,
		});
	};

	const saveAlt = async (id: string, alt: string) => {
		try {
			await api?.updateAlt(id, alt);
			toast.add({ type: 'success', description: 'Alt text saved' });
		} catch (e) {
			toast.add({ type: 'error', description: errorMessage(e) });
		}
	};

	const startDelete = async (item: MediaItem) => {
		if (!api) return;
		// Confirm first; confirming calls remove without force, and an in-use
		// result swaps this dialog to the page list with a force option.
		setPending({ item, inUse: null });
	};

	const confirmDelete = async (force: boolean) => {
		if (!api || !pending) return;
		setDeleting(true);
		try {
			const result = await api.remove(pending.item.id, { force });
			if (result.deleted) {
				toast.add({ type: 'success', description: 'Image deleted' });
				setPending(null);
			} else {
				setPending({ item: pending.item, inUse: result.inUse });
			}
		} catch (e) {
			toast.add({ type: 'error', description: errorMessage(e) });
			setPending(null);
		} finally {
			setDeleting(false);
		}
	};

	return (
		<div className='flex h-full flex-col gap-4 overflow-auto p-4'>
			<div className='flex flex-wrap items-center justify-between gap-2'>
				<h1 className='flex items-center gap-2 text-2xl font-bold'>
					<ImagesIcon />
					<span>Images</span>
				</h1>
				<Button
					type='button'
					disabled={!api || atCap || uploading || !data}
					onClick={() => inputRef.current?.click()}
				>
					<UploadIcon /> Upload images
				</Button>
				<input
					ref={inputRef}
					type='file'
					accept='image/*'
					multiple
					hidden
					onChange={(e) => {
						if (e.target.files) void uploadFiles(e.target.files);
						e.target.value = '';
					}}
				/>
			</div>

			{data && <CapacityBar usage={data.usage} />}

			<section
				aria-label='Upload drop zone'
				onDragOver={(e) => {
					e.preventDefault();
					if (!atCap) setDragging(true);
				}}
				onDragLeave={() => setDragging(false)}
				onDrop={(e) => {
					e.preventDefault();
					setDragging(false);
					void uploadFiles(e.dataTransfer.files);
				}}
				className={cn(
					'rounded-md border-2 border-dashed border-foreground/20 p-6 text-center text-sm text-muted-foreground transition-colors',
					dragging && 'border-primary bg-primary/5',
					atCap && 'opacity-60',
				)}
			>
				{atCap
					? 'Storage limit reached. Delete some images to upload more.'
					: 'Drag and drop images here, or use the upload button. Large images are resized in your browser first.'}
			</section>

			{isPending ? (
				<div className='grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4'>
					{Array.from({ length: 8 }, (_, i) => (
						<Skeleton key={i} className='h-56 w-full' />
					))}
				</div>
			) : isError ? (
				<div className='flex flex-col items-center gap-2 rounded-md border border-destructive/40 p-6 text-sm'>
					<p className='text-destructive'>
						Could not load images: {errorMessage(error)}
					</p>
					<Button variant='outline' onClick={() => refetch()}>
						Retry
					</Button>
				</div>
			) : data.items.length === 0 ? (
				<p className='py-10 text-center text-sm text-muted-foreground'>
					No images yet. Upload your first one above.
				</p>
			) : (
				<ul className='grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4'>
					{data.items.map((item) => (
						<MediaCard
							key={item.id}
							item={item}
							onSaveAlt={saveAlt}
							onDelete={startDelete}
						/>
					))}
				</ul>
			)}

			<AlertDialog
				open={!!pending}
				onOpenChange={(o) => {
					if (!o && !deleting) setPending(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{pending?.inUse ? 'This image is in use' : 'Delete this image?'}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{pending?.inUse
								? 'It appears on the pages below. Deleting it will leave broken images there.'
								: `${pending?.item.filename ?? 'This image'} will be permanently removed.`}
						</AlertDialogDescription>
					</AlertDialogHeader>
					{pending?.inUse && (
						<ul className='max-h-48 list-disc overflow-auto pl-5 text-sm'>
							{pending.inUse.map((ref) => (
								<li key={ref.href}>
									<a
										href={ref.href}
										target='_blank'
										rel='noreferrer'
										className='underline'
									>
										{ref.label}
									</a>
								</li>
							))}
						</ul>
					)}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
						<AlertDialogAction
							variant='destructive'
							disabled={deleting}
							onClick={(e) => {
								e.preventDefault();
								void confirmDelete(!!pending?.inUse);
							}}
						>
							{pending?.inUse ? 'Delete anyway' : 'Delete'}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
