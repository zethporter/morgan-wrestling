import type { Editor } from '@tiptap/react';
import { cn } from '../../lib/utils';
import { Separator } from '../ui/separator';
import { BoldToggle } from './tb-components/bold-toggle';
import { BulletListToggle } from './tb-components/bullet-list-toggle';
import { HeadingSelect } from './tb-components/heading';
import { HighlightPicker } from './tb-components/highlight-picker';
import { ImageButton } from './tb-components/image-button';
import { ItalicToggle } from './tb-components/italic-toggle';
import { LinkButton } from './tb-components/link-button';
import { OrderedListToggle } from './tb-components/ordered-list-toggle';
import { QuoteToggle } from './tb-components/quote-toggle';
import {
	ClearFormattingButton,
	CodeBlockToggle,
	CodeToggle,
	HorizontalRuleButton,
	RedoButton,
	SubscriptToggle,
	SuperscriptToggle,
	UndoButton,
} from './tb-components/simple-toggles';
import { StrikeToggle } from './tb-components/strike-toggle';
import { TextAlignToggle } from './tb-components/text-align-toggle';
import { UnderlineToggle } from './tb-components/underline-toggle';
import { YoutubeButton } from './tb-components/youtube-button';

const Group = ({ children }: { children: React.ReactNode }) => (
	<div className='flex flex-row flex-wrap items-center gap-1'>{children}</div>
);

const Divider = () => (
	<Separator orientation='vertical' className='hidden h-6 sm:block' />
);

export function Toolbar({
	editor,
	className,
}: {
	editor?: Editor | null;
	className?: string;
}) {
	if (!editor) {
		return null;
	}
	return (
		<div
			role='toolbar'
			aria-label='Text formatting'
			className={cn(
				'flex flex-row flex-wrap items-center justify-start gap-x-2 gap-y-1 p-1 rounded-sm bg-background',
				className,
			)}
		>
			<Group>
				<UndoButton />
				<RedoButton />
			</Group>
			<Divider />
			<HeadingSelect />
			<Divider />
			<Group>
				<BoldToggle />
				<ItalicToggle />
				<UnderlineToggle />
				<StrikeToggle />
				<SubscriptToggle />
				<SuperscriptToggle />
				<HighlightPicker />
				<CodeToggle />
			</Group>
			<Divider />
			<Group>
				<TextAlignToggle />
			</Group>
			<Divider />
			<Group>
				<BulletListToggle />
				<OrderedListToggle />
				<QuoteToggle />
				<CodeBlockToggle />
				<HorizontalRuleButton />
			</Group>
			<Divider />
			<Group>
				<LinkButton />
				<ClearFormattingButton />
			</Group>
			<Divider />
			<Group>
				<ImageButton />
				<YoutubeButton />
			</Group>
		</div>
	);
}
