import { type NodeViewProps, NodeViewWrapper } from '@tiptap/react';
import { useEffect, useRef, useState } from 'react';
import {
	parseImageStyle,
	sanitizeImageStyle,
	serializeImageStyle,
} from '../image-style';
import { PropertiesPanel } from './properties-panel';
import {
	applyPatch,
	type StyleMap,
	type StylePatch,
	splitFrameStyle,
} from './style-utils';

const MIN_PERCENT = 5;
const MAX_PERCENT = 100;

const HANDLES = [
	{ side: 'left', sign: -1, className: 'left-[-8px]' },
	{ side: 'right', sign: 1, className: 'right-[-8px]' },
] as const;

export const ImageView = ({
	node,
	selected,
	editor,
	updateAttributes,
	deleteNode,
}: NodeViewProps) => {
	const [preview, setPreview] = useState<StylePatch | null>(null);
	const wrapperRef = useRef<HTMLDivElement>(null);
	const frameRef = useRef<HTMLDivElement>(null);

	const stored = parseImageStyle(String(node.attrs.style ?? ''));
	const current: StyleMap = preview ? applyPatch(stored, preview) : stored;
	const effective = parseImageStyle(
		sanitizeImageStyle(serializeImageStyle(current)),
	);
	const { frame, image } = splitFrameStyle(effective);
	const editable = editor.isEditable;

	useEffect(() => {
		if (!selected) setPreview(null);
	}, [selected]);

	const commit = (patch: StylePatch) => {
		setPreview(null);
		updateAttributes({
			style: serializeImageStyle(applyPatch(stored, patch)),
		});
	};

	const startResize = (event: React.PointerEvent, sign: number) => {
		event.preventDefault();
		event.stopPropagation();
		const wrapper = wrapperRef.current;
		const frameEl = frameRef.current;
		if (!wrapper || !frameEl) return;
		const target = event.currentTarget as HTMLElement;
		target.setPointerCapture(event.pointerId);
		const containerWidth = wrapper.getBoundingClientRect().width || 1;
		const startWidth = frameEl.getBoundingClientRect().width;
		const startX = event.clientX;
		let percent: number | null = null;

		const move = (e: PointerEvent) => {
			const next =
				((startWidth + sign * (e.clientX - startX)) / containerWidth) * 100;
			percent =
				Math.round(Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, next)) * 10) /
				10;
			setPreview({ width: `${percent}%` });
		};
		const end = () => {
			target.removeEventListener('pointermove', move);
			target.removeEventListener('pointerup', end);
			target.removeEventListener('pointercancel', end);
			if (percent === null) setPreview(null);
			else commit({ width: `${percent}%` });
		};
		target.addEventListener('pointermove', move);
		target.addEventListener('pointerup', end);
		target.addEventListener('pointercancel', end);
	};

	const frameStyle: React.CSSProperties = {
		position: 'relative',
		...Object.fromEntries(
			Object.entries(frame).map(([k, v]) => [toCamel(k), v]),
		),
	};
	const imageStyle: React.CSSProperties = {
		boxSizing: 'border-box',
		display: 'block',
		...Object.fromEntries(
			Object.entries(image).map(([k, v]) => [toCamel(k), v]),
		),
		width: '100%',
	};

	return (
		<NodeViewWrapper
			ref={wrapperRef}
			className='image-node-view'
			contentEditable={false}
		>
			<div ref={frameRef} style={frameStyle} data-drag-handle=''>
				<img
					src={node.attrs.src}
					alt={node.attrs.alt ?? ''}
					title={node.attrs.title ?? undefined}
					draggable={false}
					style={{
						...imageStyle,
						outline: selected ? '2px solid var(--ring, #3b82f6)' : undefined,
						outlineOffset: 2,
					}}
				/>
				{selected &&
					editable &&
					HANDLES.map(({ side, sign, className }) => (
						<div
							key={side}
							title={`Drag to resize from the ${side}`}
							className={`absolute top-1/2 h-10 w-4 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-background bg-primary shadow ${className}`}
							style={{ touchAction: 'none' }}
							onPointerDown={(event) => startResize(event, sign)}
						/>
					))}
			</div>
			{selected && editable && (
				<PropertiesPanel
					style={stored}
					alt={node.attrs.alt ?? ''}
					title={node.attrs.title ?? ''}
					onPreview={(patch) => setPreview(patch)}
					onCommit={commit}
					onAttrs={(attrs) => updateAttributes(attrs)}
					onReset={() =>
						commit(
							Object.fromEntries(Object.keys(stored).map((k) => [k, null])),
						)
					}
					onDelete={() => deleteNode()}
				/>
			)}
		</NodeViewWrapper>
	);
};

const toCamel = (property: string) =>
	property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
