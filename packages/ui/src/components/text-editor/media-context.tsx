import { createContext, type ReactNode, useContext } from 'react';

/**
 * The editor lives in `packages/ui` and cannot import the admin app's server
 * functions, so the admin hands them in through this context (provided once, in
 * the protected layout). Anything that needs the media library — the image
 * picker — reads it from here.
 */
export type MediaItem = {
	id: string;
	/** R2 object key: `<sha256 hex>.<ext>`. */
	key: string;
	/** Relative URL, `/media/<key>`; use `mediaUrl(key)` from `./image-style`. */
	url: string;
	filename: string;
	contentType: string;
	size: number;
	width: number;
	height: number;
	alt: string;
	createdAt: string;
};

export type MediaUsage = { usedBytes: number; capBytes: number };

export type MediaReference = { label: string; href: string };

export type MediaApi = {
	list: () => Promise<{ items: MediaItem[]; usage: MediaUsage }>;
	/** Upload one already-resized image. Rejects when over the cap or not an image. */
	upload: (
		file: File,
		dimensions: { width: number; height: number },
	) => Promise<MediaItem>;
	updateAlt: (id: string, alt: string) => Promise<MediaItem>;
	/** Without `force`, an in-use image is not deleted and `inUse` lists the pages. */
	remove: (
		id: string,
		options?: { force?: boolean },
	) => Promise<{ deleted: true } | { deleted: false; inUse: MediaReference[] }>;
};

const MediaContext = createContext<MediaApi | null>(null);

export const MediaProvider = ({
	api,
	children,
}: {
	api: MediaApi;
	children: ReactNode;
}) => <MediaContext.Provider value={api}>{children}</MediaContext.Provider>;

/** `null` when no provider is mounted — the editor then hides the image button's library. */
export const useMedia = () => useContext(MediaContext);
