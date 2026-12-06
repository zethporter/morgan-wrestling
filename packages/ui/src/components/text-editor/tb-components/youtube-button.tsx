import { Button } from '@morgan-wrestling/ui/components/ui/button';
import { Input } from '@morgan-wrestling/ui/components/ui/input';
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from '@morgan-wrestling/ui/components/ui/popover';
import { Skeleton } from '@morgan-wrestling/ui/components/ui/skeleton';
import { Toggle } from '@morgan-wrestling/ui/components/ui/toggle';
import { useCurrentEditor, useEditorState } from '@tiptap/react';
import { SquarePlayIcon } from 'lucide-react';
import { useState } from 'react';
import { moveCursorPastSelectedNode } from '../selection';
import { parseYoutubeId } from './youtube-id';

type YoutubeOpts = { src: string; start?: number };
type YoutubeCmd = { setYoutubeVideo: (o: YoutubeOpts) => unknown };
// Cast: @tiptap/extension-youtube currently resolves a different @tiptap/core copy
// than this package, so its command typing augmentation does not apply here.
type WithYoutube<T> = T & YoutubeCmd;

export const YoutubeButton = ({ size }: { size?: 'default' | 'sm' }) => {
	const { editor } = useCurrentEditor();
	const editorState = useEditorState({
		editor,
		selector: ({ editor }) => ({
			canEmbed: !!(
				editor?.can() as WithYoutube<object> | undefined
			)?.setYoutubeVideo({
				src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
			}),
		}),
	});
	const [open, setOpen] = useState(false);
	const [url, setUrl] = useState('');
	const [error, setError] = useState<string | null>(null);

	if (!editor || !editorState) {
		return <Skeleton className='h-9 w-9' />;
	}

	const submit = () => {
		const parsed = parseYoutubeId(url);
		if (!parsed) {
			setError('Enter a valid YouTube video URL.');
			return;
		}
		moveCursorPastSelectedNode(editor);
		const chain = editor.chain().focus() as unknown as WithYoutube<{
			run: () => boolean;
		}>;
		const ok = (
			chain.setYoutubeVideo({
				src: `https://www.youtube.com/watch?v=${parsed.id}`,
				start: parsed.start,
			}) as { run: () => boolean }
		).run();
		if (!ok) {
			setError('Could not insert the video here.');
			return;
		}
		setUrl('');
		setError(null);
		setOpen(false);
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Toggle
						size={size}
						pressed={false}
						variant='outline'
						disabled={!editorState.canEmbed}
						aria-label='embed-youtube'
					>
						<SquarePlayIcon />
					</Toggle>
				}
			/>
			<PopoverContent>
				<PopoverTitle>Embed YouTube video</PopoverTitle>
				<form
					className='flex flex-col gap-2'
					onSubmit={(e) => {
						e.preventDefault();
						submit();
					}}
				>
					<Input
						value={url}
						placeholder='https://youtu.be/... (t=90 for start)'
						aria-invalid={!!error}
						onChange={(e) => {
							setUrl(e.target.value);
							setError(null);
						}}
					/>
					{error && (
						<p role='alert' className='text-destructive text-xs'>
							{error}
						</p>
					)}
					<Button type='submit' size='sm'>
						Embed
					</Button>
				</form>
			</PopoverContent>
		</Popover>
	);
};
