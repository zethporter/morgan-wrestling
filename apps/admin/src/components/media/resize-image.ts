const MAX_DIMENSION = 2000;
const QUALITY = 0.85;

export type ResizedImage = { file: File; width: number; height: number };

/**
 * Downscale to at most MAX_DIMENSION on the long edge and re-encode as WebP
 * (GIFs and SVGs are passed through untouched so animation/vectors survive).
 * Local copy: swap for the editor's shared helper if one is added.
 */
export async function resizeImage(file: File): Promise<ResizedImage> {
	const bitmap = await createImageBitmap(file);
	const { width: w, height: h } = bitmap;
	if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
		bitmap.close();
		return { file, width: w, height: h };
	}
	const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h));
	const width = Math.round(w * scale);
	const height = Math.round(h * scale);
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas is not supported in this browser');
	ctx.drawImage(bitmap, 0, 0, width, height);
	bitmap.close();
	const blob = await new Promise<Blob | null>((resolve) =>
		canvas.toBlob(resolve, 'image/webp', QUALITY),
	);
	if (!blob) throw new Error('Could not encode image');
	const name = `${file.name.replace(/\.[^.]+$/, '')}.webp`;
	return {
		file: new File([blob], name, { type: 'image/webp' }),
		width,
		height,
	};
}
