import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Extension } from '@tiptap/react';
import type { MediaApi } from '../media-context';
import { moveCursorPastSelectedNode } from '../selection';
import {
	errorMessage,
	imageAttrsFromItem,
	isImageFile,
	processAndUpload,
} from './pipeline';

export type ImageUploadOptions = {
	/** Read lazily so it always sees the current `useMedia()` value. */
	getMedia: () => MediaApi | null;
	/** Called with a readable message when an upload is rejected. */
	onError: (message: string) => void;
};

/** Handles image files dropped or pasted into the editor. */
export const ImageUpload = Extension.create<ImageUploadOptions>({
	name: 'imageUpload',

	addOptions() {
		return {
			getMedia: () => null,
			onError: (message) => console.error(message),
		};
	},

	addProseMirrorPlugins() {
		const { editor } = this;
		const options = this.options;

		const run = async (files: File[], position: number | null) => {
			const media = options.getMedia();
			if (!media) return;
			let at = position;
			for (const file of files) {
				try {
					const item = await processAndUpload(media, file);
					const node = { type: 'image', attrs: imageAttrsFromItem(item) };
					if (at === null) moveCursorPastSelectedNode(editor);
					const chain = editor.chain().focus();
					if (at === null) chain.insertContent(node).run();
					else {
						chain
							.insertContentAt(
								Math.min(at, editor.state.doc.content.size),
								node,
							)
							.run();
					}
					at = editor.state.selection.to;
				} catch (error) {
					options.onError(errorMessage(error));
				}
			}
		};

		const imagesIn = (list: FileList | null | undefined) =>
			Array.from(list ?? []).filter(isImageFile);

		return [
			new Plugin({
				key: new PluginKey('imageUpload'),
				props: {
					handleDrop(view, event) {
						const files = imagesIn(event.dataTransfer?.files);
						if (!files.length || !options.getMedia()) return false;
						event.preventDefault();
						const found = view.posAtCoords({
							left: event.clientX,
							top: event.clientY,
						});
						void run(files, found?.pos ?? null);
						return true;
					},
					handlePaste(_view, event) {
						const data = event.clipboardData;
						const files = imagesIn(data?.files);
						if (!files.length || !options.getMedia()) return false;
						// Pasted spreadsheets carry an image preview next to their text.
						if (data?.getData('text/plain')) return false;
						event.preventDefault();
						void run(files, null);
						return true;
					},
				},
			}),
		];
	},
});
