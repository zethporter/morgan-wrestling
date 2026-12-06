import { Skeleton } from '@morgan-wrestling/ui/components/ui/skeleton';
import { Toggle } from '@morgan-wrestling/ui/components/ui/toggle';
import { cn } from '@morgan-wrestling/ui/lib/utils';
import { type Editor, useCurrentEditor, useEditorState } from '@tiptap/react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
	Code2Icon,
	CodeIcon,
	MinusIcon,
	RedoIcon,
	RemoveFormattingIcon,
	SubscriptIcon,
	SuperscriptIcon,
	UndoIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

const variants = cva('', {
	variants: {
		size: { default: 'w-9 h-9', sm: 'w-8 h-8' },
	},
	defaultVariants: { size: 'default' },
});

type Props = VariantProps<typeof variants>;

type Config = {
	label: string;
	icon: ReactNode;
	/** Mark/node name for the pressed state; omit for plain action buttons. */
	active?: string;
	can: (editor: Editor) => boolean;
	run: (editor: Editor) => void;
};

const makeToggle = (config: Config) => {
	const Component = ({ size }: Props) => {
		const { editor } = useCurrentEditor();
		const state = useEditorState({
			editor,
			selector: ({ editor }) => ({
				isActive: config.active
					? (editor?.isActive(config.active) ?? false)
					: false,
				canRun: editor ? config.can(editor) : false,
			}),
		});

		if (!editor || !state) {
			return <Skeleton className={cn(variants({ size }))} />;
		}

		return (
			<Toggle
				size={size}
				pressed={state.isActive}
				disabled={!state.canRun}
				onClick={() => config.run(editor)}
				variant='outline'
				aria-label={config.label}
			>
				{config.icon}
			</Toggle>
		);
	};
	return Component;
};

export const UndoButton = makeToggle({
	label: 'undo',
	icon: <UndoIcon />,
	can: (e) => e.can().undo(),
	run: (e) => e.chain().focus().undo().run(),
});

export const RedoButton = makeToggle({
	label: 'redo',
	icon: <RedoIcon />,
	can: (e) => e.can().redo(),
	run: (e) => e.chain().focus().redo().run(),
});

export const SubscriptToggle = makeToggle({
	label: 'toggle-subscript',
	icon: <SubscriptIcon />,
	active: 'subscript',
	can: (e) => e.can().toggleSubscript(),
	run: (e) => e.chain().focus().toggleSubscript().run(),
});

export const SuperscriptToggle = makeToggle({
	label: 'toggle-superscript',
	icon: <SuperscriptIcon />,
	active: 'superscript',
	can: (e) => e.can().toggleSuperscript(),
	run: (e) => e.chain().focus().toggleSuperscript().run(),
});

export const CodeToggle = makeToggle({
	label: 'toggle-inline-code',
	icon: <CodeIcon />,
	active: 'code',
	can: (e) => e.can().toggleCode(),
	run: (e) => e.chain().focus().toggleCode().run(),
});

export const CodeBlockToggle = makeToggle({
	label: 'toggle-code-block',
	icon: <Code2Icon />,
	active: 'codeBlock',
	can: (e) => e.can().toggleCodeBlock(),
	run: (e) => e.chain().focus().toggleCodeBlock().run(),
});

export const HorizontalRuleButton = makeToggle({
	label: 'insert-horizontal-rule',
	icon: <MinusIcon />,
	can: (e) => e.can().setHorizontalRule(),
	run: (e) => e.chain().focus().setHorizontalRule().run(),
});

export const ClearFormattingButton = makeToggle({
	label: 'clear-formatting',
	icon: <RemoveFormattingIcon />,
	can: () => true,
	run: (e) => e.chain().focus().unsetAllMarks().clearNodes().run(),
});
