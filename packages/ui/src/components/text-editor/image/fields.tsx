import { type ReactNode, useEffect, useState } from 'react';
import { cn } from '../../../lib/utils';
import { Input } from '../../ui/input';
import { NativeSelect, NativeSelectOption } from '../../ui/native-select';
import { isValidStyle, type StyleMap, type StylePatch } from './style-utils';

export const Field = ({
	label,
	error,
	children,
	className,
}: {
	label: string;
	error?: string | null;
	children: ReactNode;
	className?: string;
}) => (
	<div className={cn('flex min-w-0 flex-col gap-1', className)}>
		<span className='text-xs font-medium text-muted-foreground'>{label}</span>
		{children}
		{error && <span className='text-xs text-destructive'>{error}</span>}
	</div>
);

type Handlers = {
	onPreview: (patch: StylePatch) => void;
	onCommit: (patch: StylePatch) => void;
};

/** Text input that previews valid values live and commits on blur / Enter. */
export const DraftInput = ({
	value,
	validate,
	onPreview,
	onCommit,
	...rest
}: {
	value: string;
	validate: (text: string) => string | null;
	onPreview?: (text: string) => void;
	onCommit: (text: string) => void;
} & Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'onBlur'>) => {
	const [text, setText] = useState(value);
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		setText(value);
		setError(null);
	}, [value]);

	const commit = () => {
		const problem = validate(text);
		if (problem) {
			setText(value);
			setError(null);
			onPreview?.(value);
		} else if (text !== value) onCommit(text);
	};

	return (
		<div className='flex min-w-0 flex-col gap-1'>
			<Input
				{...rest}
				value={text}
				aria-invalid={error ? true : undefined}
				onChange={(event) => {
					const next = event.target.value;
					setText(next);
					const problem = validate(next);
					setError(problem);
					if (!problem) onPreview?.(next);
				}}
				onBlur={commit}
				onKeyDown={(event) => {
					event.stopPropagation();
					if (event.key === 'Enter') {
						event.preventDefault();
						commit();
					}
				}}
			/>
			{error && <span className='text-xs text-destructive'>{error}</span>}
		</div>
	);
};

const splitUnit = (value: string, units: string[]) => {
	const match = /^(-?\d*\.?\d+)([a-z%]*)$/.exec(value);
	if (match && units.includes(match[2]))
		return { num: match[1], unit: match[2] };
	return { num: value, unit: units[0] };
};

/** One CSS property as `<number><unit>`; empty removes the property. */
export const UnitField = ({
	label,
	property,
	style,
	units,
	placeholder,
	step,
	onPreview,
	onCommit,
}: {
	label: string;
	property: string;
	style: StyleMap;
	units: string[];
	placeholder?: string;
	step?: number;
} & Handlers) => {
	const current = splitUnit(style[property] ?? '', units);
	const [unit, setUnit] = useState(current.unit);
	useEffect(() => setUnit(current.unit), [current.unit]);

	const build = (num: string, u: string) =>
		num.trim() === '' ? null : `${num.trim()}${u}`;
	const validate = (num: string, u = unit) => {
		const value = build(num, u);
		if (value === null || isValidStyle(property, value)) return null;
		return 'Value out of range';
	};

	return (
		<Field label={label}>
			<div className='flex gap-1'>
				<DraftInput
					inputMode='decimal'
					type='text'
					placeholder={placeholder}
					step={step}
					value={current.num}
					validate={(text) => validate(text)}
					onPreview={(text) => onPreview({ [property]: build(text, unit) })}
					onCommit={(text) => onCommit({ [property]: build(text, unit) })}
				/>
				{units.length > 1 && (
					<NativeSelect
						aria-label={`${label} unit`}
						value={unit}
						onChange={(event) => {
							const next = event.target.value;
							setUnit(next);
							if (current.num && !validate(current.num, next))
								onCommit({ [property]: build(current.num, next) });
						}}
					>
						{units.map((u) => (
							<NativeSelectOption key={u} value={u}>
								{u}
							</NativeSelectOption>
						))}
					</NativeSelect>
				)}
			</div>
		</Field>
	);
};

/** A property whose value is a free string checked by the allowlist. */
export const RawField = ({
	label,
	property,
	style,
	placeholder,
	onPreview,
	onCommit,
}: {
	label: string;
	property: string;
	style: StyleMap;
	placeholder?: string;
} & Handlers) => (
	<Field label={label}>
		<DraftInput
			placeholder={placeholder}
			value={style[property] ?? ''}
			validate={(text) =>
				text.trim() === '' || isValidStyle(property, text.trim())
					? null
					: 'Not an allowed value'
			}
			onPreview={(text) => onPreview({ [property]: text.trim() || null })}
			onCommit={(text) => onCommit({ [property]: text.trim() || null })}
		/>
	</Field>
);
