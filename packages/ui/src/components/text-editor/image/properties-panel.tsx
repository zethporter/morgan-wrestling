import {
	AlignCenterIcon,
	AlignLeftIcon,
	AlignRightIcon,
	ChevronDownIcon,
	PanelLeftIcon,
	PanelRightIcon,
	PlusIcon,
	RotateCcwIcon,
	Trash2Icon,
	XIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { NativeSelect, NativeSelectOption } from '../../ui/native-select';
import { SHADOW_PRESETS, serializeImageStyle } from '../image-style';
import { DraftInput, Field, RawField, UnitField } from './fields';
import {
	ADVANCED_PROPERTIES,
	ALIGNMENT_PATCHES,
	type Alignment,
	getAlignment,
	isValidStyle,
	type StyleMap,
	type StylePatch,
} from './style-utils';

export type PanelProps = {
	style: StyleMap;
	alt: string;
	title: string;
	onPreview: (patch: StylePatch) => void;
	onCommit: (patch: StylePatch) => void;
	onAttrs: (attrs: { alt?: string; title?: string }) => void;
	onReset: () => void;
	onDelete: () => void;
};

const ALIGNMENTS: {
	value: Alignment;
	label: string;
	icon: typeof AlignLeftIcon;
}[] = [
	{ value: 'left', label: 'Align left', icon: AlignLeftIcon },
	{ value: 'center', label: 'Align center', icon: AlignCenterIcon },
	{ value: 'right', label: 'Align right', icon: AlignRightIcon },
	{ value: 'float-left', label: 'Float left, text wraps', icon: PanelLeftIcon },
	{
		value: 'float-right',
		label: 'Float right, text wraps',
		icon: PanelRightIcon,
	},
];

const SHADOW_LABELS = ['None', 'Small', 'Medium', 'Large'];
const BORDER_STYLES = ['solid', 'dashed', 'dotted'];
const FIT_OPTIONS = ['cover', 'contain', 'fill', 'none', 'scale-down'];

const parseBorder = (value: string | undefined) => {
	const match = /^(\d{1,2})px (solid|dashed|dotted) (\S+)$/.exec(value ?? '');
	return {
		width: match?.[1] ?? '0',
		kind: match?.[2] ?? 'solid',
		color: match && /^#[0-9a-f]{6}$/.test(match[3]) ? match[3] : '#000000',
	};
};

const BorderControls = ({
	style,
	onCommit,
}: Pick<PanelProps, 'style' | 'onCommit'>) => {
	const border = parseBorder(style.border);
	const set = (next: Partial<typeof border>) => {
		const merged = { ...border, ...next };
		onCommit({
			border:
				Number(merged.width) > 0
					? `${merged.width}px ${merged.kind} ${merged.color}`
					: null,
		});
	};
	return (
		<div className='grid grid-cols-3 gap-2'>
			<Field label='Border width (px)'>
				<DraftInput
					inputMode='numeric'
					value={border.width}
					validate={(text) =>
						/^\d{1,2}$/.test(text) && Number(text) <= 20 ? null : '0 to 20'
					}
					onCommit={(text) => set({ width: String(Number(text)) })}
				/>
			</Field>
			<Field label='Border style'>
				<NativeSelect
					className='w-full'
					value={border.kind}
					onChange={(event) => set({ kind: event.target.value })}
				>
					{BORDER_STYLES.map((kind) => (
						<NativeSelectOption key={kind} value={kind}>
							{kind}
						</NativeSelectOption>
					))}
				</NativeSelect>
			</Field>
			<Field label='Border color'>
				<input
					type='color'
					aria-label='Border color'
					className='h-9 w-full cursor-pointer rounded-md border border-input bg-transparent p-1'
					value={border.color}
					onChange={(event) => set({ color: event.target.value.toLowerCase() })}
				/>
			</Field>
		</div>
	);
};

type Row = { id: number; property: string; value: string };
let rowId = 0;
const rowsFromStyle = (style: StyleMap): Row[] =>
	Object.entries(style)
		.filter(([property]) => ADVANCED_PROPERTIES.includes(property))
		.map(([property, value]) => ({ id: rowId++, property, value }));

const validRows = (rows: Row[]): StyleMap => {
	const result: StyleMap = {};
	for (const row of rows)
		if (isValidStyle(row.property, row.value)) result[row.property] = row.value;
	return result;
};

const AdvancedSection = ({
	style,
	onCommit,
}: Pick<PanelProps, 'style' | 'onCommit'>) => {
	const [rows, setRows] = useState(() => rowsFromStyle(style));
	const styleKey = serializeImageStyle(style);

	// Re-sync when the style changes from outside this section.
	useEffect(() => {
		const local = validRows(rows);
		const external = Object.fromEntries(
			Object.entries(style).filter(([property]) =>
				ADVANCED_PROPERTIES.includes(property),
			),
		);
		if (serializeImageStyle(local) !== serializeImageStyle(external))
			setRows(rowsFromStyle(style));
		// biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the serialized style
	}, [styleKey]);

	const update = (next: Row[]) => {
		setRows(next);
		const before = validRows(rows);
		const after = validRows(next);
		const patch: StylePatch = {};
		for (const property of Object.keys(before))
			if (!(property in after)) patch[property] = null;
		for (const [property, value] of Object.entries(after))
			if (before[property] !== value) patch[property] = value;
		if (Object.keys(patch).length) onCommit(patch);
	};

	return (
		<div className='flex flex-col gap-2'>
			{rows.map((row) => {
				const invalid =
					row.value !== '' && !isValidStyle(row.property, row.value);
				return (
					<div key={row.id} className='flex flex-col gap-1'>
						<div className='flex gap-1'>
							<NativeSelect
								aria-label='Property'
								className='w-40 shrink-0'
								value={row.property}
								onChange={(event) =>
									update(
										rows.map((r) =>
											r.id === row.id
												? { ...r, property: event.target.value }
												: r,
										),
									)
								}
							>
								{ADVANCED_PROPERTIES.map((property) => (
									<NativeSelectOption key={property} value={property}>
										{property}
									</NativeSelectOption>
								))}
							</NativeSelect>
							<Input
								aria-label='Value'
								aria-invalid={invalid ? true : undefined}
								value={row.value}
								onChange={(event) =>
									update(
										rows.map((r) =>
											r.id === row.id ? { ...r, value: event.target.value } : r,
										),
									)
								}
							/>
							<Button
								type='button'
								variant='ghost'
								size='icon'
								aria-label='Remove property'
								onClick={() => update(rows.filter((r) => r.id !== row.id))}
							>
								<XIcon />
							</Button>
						</div>
						{invalid && (
							<span className='text-xs text-destructive'>
								Not an allowed value for {row.property}
							</span>
						)}
					</div>
				);
			})}
			<Button
				type='button'
				variant='outline'
				size='sm'
				className='w-fit'
				onClick={() =>
					setRows([...rows, { id: rowId++, property: 'width', value: '' }])
				}
			>
				<PlusIcon /> Add property
			</Button>
		</div>
	);
};

export const PropertiesPanel = (props: PanelProps) => {
	const { style, onPreview, onCommit } = props;
	const [showAdvanced, setShowAdvanced] = useState(false);
	const handlers = { onPreview, onCommit };
	const alignment = getAlignment(style);
	const shadowIndex = Math.max(
		0,
		(SHADOW_PRESETS as readonly string[]).indexOf(
			style['box-shadow'] ?? 'none',
		),
	);

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: keeps keystrokes out of ProseMirror
		<div
			className='mt-2 flex w-full flex-col gap-3 rounded-md border bg-card p-3 text-card-foreground shadow-sm'
			style={{ clear: 'both' }}
			onKeyDown={(event) => event.stopPropagation()}
		>
			<div className='grid grid-cols-2 gap-2'>
				<Field label='Alt text'>
					<DraftInput
						value={props.alt}
						validate={() => null}
						onCommit={(alt) => props.onAttrs({ alt })}
					/>
				</Field>
				<Field label='Title'>
					<DraftInput
						value={props.title}
						validate={() => null}
						onCommit={(title) => props.onAttrs({ title })}
					/>
				</Field>
			</div>

			<Field label='Alignment'>
				<div className='flex flex-wrap gap-1'>
					{ALIGNMENTS.map(({ value, label, icon: Icon }) => (
						<Button
							key={value}
							type='button'
							size='icon'
							variant={alignment === value ? 'default' : 'outline'}
							aria-label={label}
							title={label}
							aria-pressed={alignment === value}
							onClick={() => onCommit(ALIGNMENT_PATCHES[value])}
						>
							<Icon />
						</Button>
					))}
				</div>
			</Field>

			<div className='grid grid-cols-2 gap-2'>
				<UnitField
					label='Width'
					property='width'
					style={style}
					units={['%', 'px']}
					placeholder='auto'
					{...handlers}
				/>
				<UnitField
					label='Height (px)'
					property='height'
					style={style}
					units={['px']}
					placeholder='auto'
					{...handlers}
				/>
				<RawField
					label='Aspect ratio'
					property='aspect-ratio'
					style={style}
					placeholder='16 / 9'
					{...handlers}
				/>
				<Field label='Object fit'>
					<NativeSelect
						className='w-full'
						value={style['object-fit'] ?? ''}
						onChange={(event) =>
							onCommit({ 'object-fit': event.target.value || null })
						}
					>
						<NativeSelectOption value=''>default</NativeSelectOption>
						{FIT_OPTIONS.map((fit) => (
							<NativeSelectOption key={fit} value={fit}>
								{fit}
							</NativeSelectOption>
						))}
					</NativeSelect>
				</Field>
				<UnitField
					label='Corner radius'
					property='border-radius'
					style={style}
					units={['px', 'rem', '%']}
					placeholder='0'
					{...handlers}
				/>
				<UnitField
					label='Opacity (0 to 1)'
					property='opacity'
					style={style}
					units={['']}
					placeholder='1'
					{...handlers}
				/>
			</div>

			<BorderControls style={style} onCommit={onCommit} />

			<Field label='Shadow'>
				<NativeSelect
					className='w-full'
					value={String(shadowIndex)}
					onChange={(event) => {
						const preset = SHADOW_PRESETS[Number(event.target.value)];
						onCommit({ 'box-shadow': preset === 'none' ? null : preset });
					}}
				>
					{SHADOW_PRESETS.map((preset, index) => (
						<NativeSelectOption key={preset} value={String(index)}>
							{SHADOW_LABELS[index] ?? preset}
						</NativeSelectOption>
					))}
				</NativeSelect>
			</Field>

			<div className='grid grid-cols-2 gap-2 sm:grid-cols-4'>
				{(['top', 'right', 'bottom', 'left'] as const).map((side) => (
					<UnitField
						key={side}
						label={`Margin ${side}`}
						property={`margin-${side}`}
						style={style}
						units={['px', 'rem', '%']}
						placeholder='0'
						{...handlers}
					/>
				))}
			</div>

			<div className='flex flex-col gap-2'>
				<Button
					type='button'
					variant='ghost'
					size='sm'
					className='w-fit'
					aria-expanded={showAdvanced}
					onClick={() => setShowAdvanced((open) => !open)}
				>
					<ChevronDownIcon
						className={
							showAdvanced
								? 'rotate-180 transition-transform'
								: 'transition-transform'
						}
					/>
					Advanced
				</Button>
				{showAdvanced && <AdvancedSection style={style} onCommit={onCommit} />}
			</div>

			<div className='flex flex-wrap justify-between gap-2'>
				<Button
					type='button'
					variant='outline'
					size='sm'
					onClick={props.onReset}
				>
					<RotateCcwIcon /> Reset to defaults
				</Button>
				<Button
					type='button'
					variant='destructive'
					size='sm'
					onClick={props.onDelete}
				>
					<Trash2Icon /> Delete image
				</Button>
			</div>
		</div>
	);
};
