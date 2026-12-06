import { IMAGE_STYLE_RULES } from '../image-style';

export type StyleMap = Record<string, string>;
export type StylePatch = Record<string, string | null>;

export const isValidStyle = (property: string, value: string) =>
	IMAGE_STYLE_RULES[property]?.(value) ?? false;

/** Applies a patch (`null` deletes) and drops anything the allowlist rejects. */
export const applyPatch = (style: StyleMap, patch: StylePatch): StyleMap => {
	const next: StyleMap = { ...style };
	for (const [property, value] of Object.entries(patch)) {
		if (value === null || value === '') delete next[property];
		else if (isValidStyle(property, value)) next[property] = value;
	}
	return next;
};

export type Alignment =
	| 'left'
	| 'center'
	| 'right'
	| 'float-left'
	| 'float-right';

const ALIGNMENT_KEYS = [
	'float',
	'display',
	'margin',
	'margin-left',
	'margin-right',
];

const nullAll = (): StylePatch =>
	Object.fromEntries(ALIGNMENT_KEYS.map((key) => [key, null]));

/** Alignment is expressed only through allowed properties. */
export const ALIGNMENT_PATCHES: Record<Alignment, StylePatch> = {
	left: { ...nullAll(), display: 'block', 'margin-right': 'auto' },
	center: {
		...nullAll(),
		display: 'block',
		'margin-left': 'auto',
		'margin-right': 'auto',
	},
	right: { ...nullAll(), display: 'block', 'margin-left': 'auto' },
	'float-left': {
		...nullAll(),
		float: 'left',
		'margin-right': '1rem',
		'margin-bottom': '0.5rem',
	},
	'float-right': {
		...nullAll(),
		float: 'right',
		'margin-left': '1rem',
		'margin-bottom': '0.5rem',
	},
};

export const getAlignment = (style: StyleMap): Alignment => {
	if (style.float === 'left') return 'float-left';
	if (style.float === 'right') return 'float-right';
	if (style['margin-left'] === 'auto' && style['margin-right'] === 'auto')
		return 'center';
	if (style['margin-left'] === 'auto') return 'right';
	return 'left';
};

/** Properties that position the image box; the rest style the `<img>` itself. */
const FRAME_KEYS = new Set([
	'width',
	'max-width',
	'float',
	'display',
	'margin',
	'margin-top',
	'margin-right',
	'margin-bottom',
	'margin-left',
]);

/** The node view wraps the image in a frame so resize handles hug the image. */
export const splitFrameStyle = (style: StyleMap) => {
	const frame: Record<string, string> = {};
	const image: Record<string, string> = {};
	for (const [property, value] of Object.entries(style)) {
		(FRAME_KEYS.has(property) ? frame : image)[property] = value;
	}
	return { frame, image };
};

/** Properties offered in the Advanced section (max-width is always forced). */
export const ADVANCED_PROPERTIES = Object.keys(IMAGE_STYLE_RULES).filter(
	(key) => key !== 'max-width',
);
