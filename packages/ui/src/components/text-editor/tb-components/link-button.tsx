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
import { cn } from '@morgan-wrestling/ui/lib/utils';
import { useCurrentEditor, useEditorState } from '@tiptap/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { LinkIcon } from 'lucide-react';
import { useState } from 'react';

const linkVariants = cva('', {
	variants: {
		size: { default: 'w-9 h-9', sm: 'w-8 h-8' },
	},
	defaultVariants: { size: 'default' },
});

const ALLOWED = ['http:', 'https:', 'mailto:', 'tel:'];

/** Returns a safe, normalized URL, or null if it isn't allowed. */
const normalizeUrl = (raw: string): string | null => {
	const value = raw.trim();
	if (!value) return null;
	const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
	try {
		const url = new URL(hasScheme ? value : `https://${value}`);
		return ALLOWED.includes(url.protocol) ? url.href : null;
	} catch {
		return null;
	}
};

export const LinkButton = ({ size }: VariantProps<typeof linkVariants>) => {
	const { editor } = useCurrentEditor();
	const state = useEditorState({
		editor,
		selector: ({ editor }) => ({
			isLink: editor?.isActive('link') ?? false,
			href: (editor?.getAttributes('link')?.href as string | undefined) ?? '',
			canLink: editor?.can().setLink({ href: 'https://example.com' }) ?? false,
		}),
	});
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState('');
	const [error, setError] = useState(false);

	if (!editor || !state) {
		return <Skeleton className={cn(linkVariants({ size }))} />;
	}

	const apply = () => {
		const href = normalizeUrl(draft);
		if (!href) {
			setError(true);
			return;
		}
		editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
		setOpen(false);
	};

	const remove = () => {
		editor.chain().focus().extendMarkRange('link').unsetLink().run();
		setOpen(false);
	};

	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				if (next) {
					setDraft(state.href);
					setError(false);
				}
				setOpen(next);
			}}
		>
			<PopoverTrigger
				render={
					<Toggle
						size={size}
						pressed={state.isLink}
						disabled={!state.canLink && !state.isLink}
						variant='outline'
						aria-label='edit-link'
					>
						<LinkIcon />
					</Toggle>
				}
			/>
			<PopoverContent>
				<PopoverTitle className='sr-only'>Link</PopoverTitle>
				<form
					className='flex flex-col gap-2'
					onSubmit={(e) => {
						e.preventDefault();
						apply();
					}}
				>
					<Input
						type='text'
						inputMode='url'
						placeholder='https://example.com'
						value={draft}
						aria-label='link-url'
						aria-invalid={error}
						onChange={(e) => {
							setDraft(e.target.value);
							setError(false);
						}}
					/>
					{error && (
						<p className='text-destructive text-xs'>
							Enter a valid http, https, mailto or tel link.
						</p>
					)}
					<div className='flex gap-2'>
						<Button type='submit' size='sm' className='flex-1'>
							Apply
						</Button>
						<Button
							type='button'
							variant='outline'
							size='sm'
							className='flex-1'
							disabled={!state.isLink}
							onClick={remove}
						>
							Remove
						</Button>
					</div>
				</form>
			</PopoverContent>
		</Popover>
	);
};
