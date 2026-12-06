import type { MediaApi, MediaItem } from '../media-context';

export const MAX_EDGE = 2000;

export class ImageUploadError extends Error {}

const readBitmap = async (file: File): Promise<ImageBitmap> => {
	try {
		return await createImageBitmap(file);
	} catch {
		throw new ImageUploadError(`"${file.name}" could not be read as an image.`);
	}
};

const withExtension = (name: string, extension: string) =>
	`${name.replace(/\.[^./\\]+$/, '') || 'image'}.${extension}`;

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
	new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const hasTransparency = (
	context: CanvasRenderingContext2D,
	w: number,
	h: number,
) => {
	const { data } = context.getImageData(0, 0, w, h);
	for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
	return false;
};

/**
 * Downscales to MAX_EDGE on the long edge and re-encodes through a canvas, which
 * also drops EXIF. WebP (JPEG fallback); PNG only when pixels are transparent;
 * GIFs pass through untouched so animation survives.
 */
export const prepareImage = async (
	file: File,
): Promise<{ file: File; width: number; height: number }> => {
	if (!file.type.startsWith('image/'))
		throw new ImageUploadError(`"${file.name}" is not an image.`);

	const bitmap = await readBitmap(file);
	try {
		if (file.type === 'image/gif')
			return { file, width: bitmap.width, height: bitmap.height };

		const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
		const width = Math.max(1, Math.round(bitmap.width * scale));
		const height = Math.max(1, Math.round(bitmap.height * scale));
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext('2d', { willReadFrequently: true });
		if (!context)
			throw new ImageUploadError('Image processing is not supported.');
		context.drawImage(bitmap, 0, 0, width, height);

		let blob: Blob | null = null;
		if (hasTransparency(context, width, height)) {
			blob = await toBlob(canvas, 'image/png');
		} else {
			blob = await toBlob(canvas, 'image/webp', 0.85);
			if (blob?.type !== 'image/webp')
				blob = await toBlob(canvas, 'image/jpeg', 0.88);
		}
		if (!blob) throw new ImageUploadError('Could not process the image.');
		const extension = blob.type.split('/')[1].replace('jpeg', 'jpg');
		return {
			file: new File([blob], withExtension(file.name, extension), {
				type: blob.type,
			}),
			width,
			height,
		};
	} finally {
		bitmap.close();
	}
};

export const errorMessage = (error: unknown) =>
	error instanceof Error && error.message
		? error.message
		: 'The upload failed. Please try again.';

/** Resize, then upload. Throws with a user-presentable message. */
export const processAndUpload = async (
	media: MediaApi,
	file: File,
): Promise<MediaItem> => {
	const prepared = await prepareImage(file);
	return media.upload(prepared.file, {
		width: prepared.width,
		height: prepared.height,
	});
};

export const imageAttrsFromItem = (item: MediaItem) => ({
	src: item.url,
	alt: item.alt,
	width: item.width,
	height: item.height,
	mediaKey: item.key,
});

export const isImageFile = (file: File) => file.type.startsWith('image/');
