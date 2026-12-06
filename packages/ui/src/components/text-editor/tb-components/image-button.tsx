import { useCurrentEditor } from '@tiptap/react';
import { ImageIcon, UploadIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '../../ui/dialog';
import { Input } from '../../ui/input';
import { Skeleton } from '../../ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/tabs';
import {
	errorMessage,
	imageAttrsFromItem,
	isImageFile,
	processAndUpload,
} from '../image/pipeline';
import { MEDIA_PATH_PREFIX } from '../image-style';
import { moveCursorPastSelectedNode } from '../selection';
import {
	type MediaApi,
	type MediaItem,
	type MediaUsage,
	useMedia,
} from '../media-context';

const formatBytes = (bytes: number) => {
	if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
	if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
	if (bytes < 1024) return `${bytes} B`;
	return `${Math.round(bytes / 1024)} KB`;
};

const isAllowedUrl = (value: string) =>
	/^https?:\/\/\S+$/i.test(value) ||
	(value.startsWith(MEDIA_PATH_PREFIX) && !/\s/.test(value));

const LibraryTab = ({
	media,
	onPick,
}: {
	media: MediaApi;
	onPick: (item: MediaItem) => void;
}) => {
	const [data, setData] = useState<{
		items: MediaItem[];
		usage: MediaUsage;
	} | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		media
			.list()
			.then((result) => !cancelled && setData(result))
			.catch((e) => !cancelled && setError(errorMessage(e)));
		return () => {
			cancelled = true;
		};
	}, [media]);

	if (error) return <p className='text-sm text-destructive'>{error}</p>;
	if (!data)
		return (
			<div className='grid grid-cols-2 gap-2 sm:grid-cols-3'>
				{[0, 1, 2].map((i) => (
					<Skeleton key={i} className='aspect-square' />
				))}
			</div>
		);

	const percent = Math.min(
		100,
		(data.usage.usedBytes / Math.max(1, data.usage.capBytes)) * 100,
	);
	return (
		<div className='flex flex-col gap-3'>
			<div className='flex flex-col gap-1'>
				<p className='text-xs text-muted-foreground'>
					{formatBytes(data.usage.usedBytes)} of{' '}
					{formatBytes(data.usage.capBytes)} used
				</p>
				<div className='h-1.5 overflow-hidden rounded-full bg-muted'>
					<div
						className={cn(
							'h-full',
							percent > 90 ? 'bg-destructive' : 'bg-primary',
						)}
						style={{ width: `${percent}%` }}
					/>
				</div>
			</div>
			{data.items.length === 0 ? (
				<p className='text-sm text-muted-foreground'>
					No images yet. Use the Upload tab to add one.
				</p>
			) : (
				<div className='grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3'>
					{data.items.map((item) => (
						<button
							key={item.id}
							type='button'
							onClick={() => onPick(item)}
							className='group flex flex-col gap-1 rounded-md border p-1 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50'
						>
							<img
								src={item.url}
								alt={item.alt}
								loading='lazy'
								className='aspect-square w-full rounded object-cover'
							/>
							<span className='truncate text-xs'>{item.filename}</span>
							<span className='text-xs text-muted-foreground'>
								{item.width} x {item.height} - {formatBytes(item.size)}
							</span>
						</button>
					))}
				</div>
			)}
		</div>
	);
};

const UploadTab = ({
	media,
	onUploaded,
}: {
	media: MediaApi;
	onUploaded: (item: MediaItem) => void;
}) => {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [dragging, setDragging] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);

	const handle = async (list: FileList | null) => {
		const file = Array.from(list ?? [])[0];
		if (!file) return;
		setError(null);
		if (!isImageFile(file)) {
			setError(`"${file.name}" is not an image.`);
			return;
		}
		setBusy(true);
		try {
			onUploaded(await processAndUpload(media, file));
		} catch (e) {
			setError(errorMessage(e));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className='flex flex-col gap-3'>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: drop target; the button inside is the accessible path */}
			<div
				onDragOver={(event) => {
					event.preventDefault();
					setDragging(true);
				}}
				onDragLeave={() => setDragging(false)}
				onDrop={(event) => {
					event.preventDefault();
					setDragging(false);
					void handle(event.dataTransfer.files);
				}}
				className={cn(
					'flex flex-col items-center gap-3 rounded-md border-2 border-dashed p-6 text-center',
					dragging && 'border-primary bg-muted',
				)}
			>
				<UploadIcon className='size-6 text-muted-foreground' />
				<p className='text-sm text-muted-foreground'>
					Drop an image here, or choose a file. Large images are resized to
					2000px and location data is removed.
				</p>
				<Button
					type='button'
					variant='outline'
					disabled={busy}
					onClick={() => inputRef.current?.click()}
				>
					{busy ? 'Uploading...' : 'Choose image'}
				</Button>
				<input
					ref={inputRef}
					type='file'
					accept='image/*'
					className='hidden'
					onChange={(event) => {
						void handle(event.target.files);
						event.target.value = '';
					}}
				/>
			</div>
			{error && (
				<p role='alert' className='text-sm text-destructive'>
					{error}
				</p>
			)}
		</div>
	);
};

const UrlTab = ({
	onInsert,
}: {
	onInsert: (url: string, alt: string) => void;
}) => {
	const [url, setUrl] = useState('');
	const [alt, setAlt] = useState('');
	const trimmed = url.trim();
	const valid = isAllowedUrl(trimmed);
	return (
		<form
			className='flex flex-col gap-3'
			onSubmit={(event) => {
				event.preventDefault();
				if (valid) onInsert(trimmed, alt.trim());
			}}
		>
			<Input
				placeholder='https://example.com/image.jpg'
				aria-label='Image URL'
				value={url}
				aria-invalid={trimmed !== '' && !valid ? true : undefined}
				onChange={(event) => setUrl(event.target.value)}
			/>
			{trimmed !== '' && !valid && (
				<p className='text-xs text-destructive'>
					Use an http(s) address or a /media/ path.
				</p>
			)}
			<Input
				placeholder='Alt text (describe the image)'
				aria-label='Alt text'
				value={alt}
				onChange={(event) => setAlt(event.target.value)}
			/>
			<Button type='submit' disabled={!valid}>
				Insert
			</Button>
		</form>
	);
};

export const ImageButton = ({
	size = 'default',
}: {
	size?: 'default' | 'sm';
}) => {
	const { editor } = useCurrentEditor();
	const media = useMedia();
	const [open, setOpen] = useState(false);

	const insert = useCallback(
		(attrs: Record<string, unknown>) => {
			if (editor) moveCursorPastSelectedNode(editor);
			editor?.chain().focus().insertContent({ type: 'image', attrs }).run();
			setOpen(false);
		},
		[editor],
	);

	if (!editor)
		return <Skeleton className={size === 'sm' ? 'h-8 w-8' : 'h-9 w-9'} />;

	return (
		<>
			<Button
				type='button'
				variant='outline'
				size='icon'
				className={size === 'sm' ? 'size-8' : undefined}
				aria-label='insert-image'
				onClick={() => setOpen(true)}
			>
				<ImageIcon />
			</Button>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent showCloseButton className='sm:max-w-xl'>
					<DialogHeader>
						<DialogTitle>Insert image</DialogTitle>
						<DialogDescription>
							{media
								? 'Pick an image from the library or upload a new one.'
								: 'Insert an image from a web address.'}
						</DialogDescription>
					</DialogHeader>
					{media ? (
						<Tabs defaultValue='library'>
							<TabsList>
								<TabsTrigger value='library'>Library</TabsTrigger>
								<TabsTrigger value='upload'>Upload new</TabsTrigger>
							</TabsList>
							<TabsContent value='library' className='pt-3'>
								<LibraryTab
									media={media}
									onPick={(item) => insert(imageAttrsFromItem(item))}
								/>
							</TabsContent>
							<TabsContent value='upload' className='pt-3'>
								<UploadTab
									media={media}
									onUploaded={(item) => insert(imageAttrsFromItem(item))}
								/>
							</TabsContent>
						</Tabs>
					) : (
						<Tabs defaultValue='url'>
							<TabsList>
								<TabsTrigger value='url'>Insert from URL</TabsTrigger>
							</TabsList>
							<TabsContent value='url' className='pt-3'>
								<UrlTab onInsert={(src, alt) => insert({ src, alt })} />
							</TabsContent>
						</Tabs>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
};
