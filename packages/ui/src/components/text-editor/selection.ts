import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/react';

/**
 * When a block image or embed is selected, `insertContent` replaces it. A new
 * document whose first block is an image starts out with exactly that selection
 * (ProseMirror selects the first atom), so inserting a second image or video
 * before clicking anywhere silently deleted the first.
 *
 * Call this before inserting: if a node is selected, the cursor moves to just
 * after it (adding an empty paragraph if it is the last block).
 */
export const moveCursorPastSelectedNode = (editor: Editor) => {
	const { selection } = editor.state;
	if (!(selection instanceof NodeSelection)) return;
	const tr = editor.state.tr;
	const end = selection.to;
	if (end >= tr.doc.content.size) {
		tr.insert(end, editor.schema.nodes.paragraph.create());
	}
	tr.setSelection(TextSelection.near(tr.doc.resolve(end), 1));
	editor.view.dispatch(tr);
};
