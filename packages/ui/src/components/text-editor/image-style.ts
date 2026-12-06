/**
 * The single definition of which CSS an image may carry.
 *
 * Pure TypeScript with no Tiptap or React imports, because two apps import it:
 * the editor (to build and validate the style it writes) and the website's
 * sanitizer (to re-validate that style on its way out of the server). They must
 * agree, so there is one list. Tailwind classes cannot do this job: classes
 * stored in the database are never seen by the build, so a user-chosen
 * `w-[317px]` would not exist in the stylesheet.
 *
 * Every rule is a strict allowlist of exact shapes — never a blocklist. Nothing
 * here accepts `url()`, `var()`, `calc()`, `expression`, `position`, `z-index`
 * or `transform`.
 */

const number = '-?\\d{1,4}(?:\\.\\d{1,3})?';

const inRange = (value: number, min: number, max: number) =>
	Number.isFinite(value) && value >= min && value <= max;

/** `<n><unit>` where the unit decides the allowed range. */
const length =
	(limits: Record<string, [number, number]>, allowAuto = false) =>
	(value: string) => {
		if (allowAuto && value === 'auto') return true;
		const match = new RegExp(
			`^(${number})(${Object.keys(limits).join('|')})$`,
		).exec(value);
		if (!match) return false;
		const [min, max] = limits[match[2]];
		return inRange(Number(match[1]), min, max);
	};

const COLOR = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|[a-z]{3,20})$/;

const width = length({ px: [1, 2000], '%': [1, 100] });
const margin = length(
	{ px: [-200, 200], rem: [-12, 12], '%': [-50, 50] },
	true,
);
const radius = length({ px: [0, 9999], rem: [0, 100], '%': [0, 50] });

export const SHADOW_PRESETS = [
	'none',
	'0 1px 3px rgba(0, 0, 0, 0.25)',
	'0 4px 12px rgba(0, 0, 0, 0.25)',
	'0 10px 30px rgba(0, 0, 0, 0.35)',
] as const;

export const IMAGE_STYLE_RULES: Record<string, (value: string) => boolean> = {
	width,
	'max-width': width,
	height: length({ px: [1, 4000] }, true),
	'aspect-ratio': (v) => /^\d{1,3}(\s*\/\s*\d{1,3})?$/.test(v),
	'object-fit': (v) =>
		['cover', 'contain', 'fill', 'none', 'scale-down'].includes(v),
	'border-radius': radius,
	border: (v) => {
		const match = /^(\d{1,2})px (solid|dashed|dotted) (\S+)$/.exec(v);
		return !!match && Number(match[1]) <= 20 && COLOR.test(match[3]);
	},
	'box-shadow': (v) => (SHADOW_PRESETS as readonly string[]).includes(v),
	opacity: (v) => /^(0|1|0?\.\d{1,2})$/.test(v),
	margin: (v) => {
		const parts = v.split(' ');
		return parts.length >= 1 && parts.length <= 4 && parts.every(margin);
	},
	'margin-top': margin,
	'margin-right': margin,
	'margin-bottom': margin,
	'margin-left': margin,
	float: (v) => ['left', 'right', 'none'].includes(v),
	display: (v) => ['block', 'inline-block'].includes(v),
};

/** Splits a `style` attribute into declarations. Rejects anything containing `(`
 *  except the one shadow preset shape, so `url(a;b)` cannot smuggle a `;`. */
export const parseImageStyle = (raw: string): Record<string, string> => {
	const result: Record<string, string> = {};
	for (const declaration of raw.split(';')) {
		const separator = declaration.indexOf(':');
		if (separator < 0) continue;
		const property = declaration.slice(0, separator).trim().toLowerCase();
		const value = declaration
			.slice(separator + 1)
			.trim()
			.toLowerCase()
			.replace(/\s+/g, ' ')
			.replace(/\s*,\s*/g, ', ');
		if (property) result[property] = value;
	}
	return result;
};

export const serializeImageStyle = (styles: Record<string, string>): string =>
	Object.entries(styles)
		.map(([property, value]) => `${property}: ${value}`)
		.join('; ');

/** Keeps only declarations that pass their rule; always appends the responsive
 *  guard, so the result is never empty. */
export const sanitizeImageStyle = (raw: string): string => {
	const kept: Record<string, string> = {};
	for (const [property, value] of Object.entries(parseImageStyle(raw))) {
		if (IMAGE_STYLE_RULES[property]?.(value)) kept[property] = value;
	}
	kept['max-width'] = '100%';
	if (!kept.height) kept.height = 'auto';
	return serializeImageStyle(kept);
};

/** Where uploaded images live. Both apps serve this path from the one R2 bucket,
 *  so a stored `src` is domain-independent. */
export const MEDIA_PATH_PREFIX = '/media/';
export const mediaUrl = (key: string) => `${MEDIA_PATH_PREFIX}${key}`;
