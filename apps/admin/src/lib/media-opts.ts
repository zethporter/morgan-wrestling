import type { MediaApi } from '@morgan-wrestling/ui/components/text-editor/media-context';
import { queryOptions } from '@tanstack/react-query';
import {
	deleteMedia,
	listMedia,
	updateMediaAlt,
	uploadMedia,
} from './media-fns';

export const MEDIA_QUERY_KEY = ['media'] as const;

export const mediaQueryOptions = queryOptions({
	queryKey: MEDIA_QUERY_KEY,
	queryFn: async () => await listMedia(),
});

/** Builds the `MediaApi` the editor consumes; `invalidate` refreshes the library. */
export const createMediaApi = (invalidate: () => void): MediaApi => ({
	list: async () => await listMedia(),
	upload: async (file, { width, height }) => {
		const form = new FormData();
		form.set('file', file);
		form.set('width', String(width));
		form.set('height', String(height));
		try {
			return await uploadMedia({ data: form });
		} finally {
			invalidate();
		}
	},
	updateAlt: async (id, alt) => {
		try {
			return await updateMediaAlt({ data: { id, alt } });
		} finally {
			invalidate();
		}
	},
	remove: async (id, options) => {
		try {
			return await deleteMedia({ data: { id, force: options?.force } });
		} finally {
			invalidate();
		}
	},
});
