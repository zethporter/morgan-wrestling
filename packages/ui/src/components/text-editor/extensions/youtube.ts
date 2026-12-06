import Youtube from '@tiptap/extension-youtube';

/*
 * Output: <div data-youtube-video><iframe src="https://www.youtube-nocookie.com/embed/ID" ...></iframe></div>
 * width/height attrs are nulled so no fixed 640x480 is emitted (ProseMirror skips null attrs).
 * `pointer-events-none` on the iframe lets clicks fall through to the wrapper div, so
 * ProseMirror can select/delete/drag the atom node (iframes otherwise swallow pointer events).
 * The video can't be played inside the editor; the live preview is for that.
 */
const YouTube = Youtube.extend({
	addAttributes() {
		return {
			...this.parent?.(),
			width: { default: null },
			height: { default: null },
		};
	},
}).configure({
	nocookie: true,
	controls: true,
	width: undefined,
	height: undefined,
	HTMLAttributes: {
		class: 'pointer-events-none aspect-video w-full rounded-md border bg-muted',
		loading: 'lazy',
		referrerpolicy: 'strict-origin-when-cross-origin',
	},
});

export default YouTube;
