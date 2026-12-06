import BaseImage from '@tiptap/extension-image';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { ImageView } from '../image/image-view';
import { sanitizeImageStyle } from '../image-style';

export type { ImageUploadOptions } from '../image/upload-extension';
export { ImageUpload } from '../image/upload-extension';

/**
 * Image with a CSS `style` attribute limited by `IMAGE_STYLE_RULES` and a
 * `data-media-key` back-reference to the media library. Output always goes
 * through `sanitizeImageStyle`, so `max-width: 100%` and a height always exist.
 */
const Image = BaseImage.extend({
	addAttributes() {
		return {
			...this.parent?.(),
			style: {
				default: null,
				parseHTML: (element) => element.getAttribute('style') || null,
				renderHTML: (attributes) => ({
					style: sanitizeImageStyle(String(attributes.style ?? '')),
				}),
			},
			mediaKey: {
				default: null,
				parseHTML: (element) => element.getAttribute('data-media-key'),
				renderHTML: (attributes) =>
					attributes.mediaKey ? { 'data-media-key': attributes.mediaKey } : {},
			},
		};
	},

	addNodeView() {
		return ReactNodeViewRenderer(ImageView);
	},
});

export default Image;
