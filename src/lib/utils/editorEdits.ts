import type * as Monaco from 'monaco-editor';

/** The part of a Monaco editor the format tools touch. */
export type EditingEditor = Pick<
	Monaco.editor.ICodeEditor,
	'getSelection' | 'getModel' | 'pushUndoStop' | 'executeEdits' | 'setSelection' | 'setPosition'
>;

/**
 * What cut and copy take from `editor`: the selection, or with nothing
 * selected the caret's whole line. `monaco` supplies the `Range` constructor,
 * which lives on the lazily imported module.
 */
export function clipboardTextForSelection(
	editor: Pick<Monaco.editor.ICodeEditor, 'getSelection' | 'getModel'> | undefined,
	monaco: Pick<typeof Monaco, 'Range'>,
): { text: string; range: Monaco.Range | null } {
	const selection = editor?.getSelection();
	const model = editor?.getModel();
	if (!selection || !model) return { text: '', range: null };

	if (!selection.isEmpty()) {
		return { text: model.getValueInRange(selection), range: selection };
	}

	// Nothing selected copies the whole line, line ending included —
	// Monaco's `emptySelectionClipboard` default, and VS Code's and Sublime
	// Text's. Kept because it is what this editor has always done; whether
	// an app that calls itself the Notepad equivalent should do it at all
	// is a separate question (#393).
	const line = selection.startLineNumber;
	const lastLine = model.getLineCount();
	return {
		text: model.getLineContent(line) + model.getEOL(),
		// Cutting that line has to take its line ending with it, so the
		// range runs to the start of the next one. The last line has no
		// next, and the range stops at its end.
		range:
			line < lastLine
				? new monaco.Range(line, 1, line + 1, 1)
				: new monaco.Range(line, 1, line, model.getLineMaxColumn(line)),
	};
}

export function insertTextAtCursor(editor: EditingEditor, text: string) {
	const selection = editor.getSelection();
	if (!selection) return;
	const op = { range: selection, text: text, forceMoveMarkers: true };
	editor.pushUndoStop();
	editor.executeEdits("my-source", [op]);
}

export function wrapAsCodeBlock(editor: EditingEditor) {
	const selection = editor.getSelection();
	const model = editor.getModel();
	if (!selection || !model) return;

	const text = model.getValueInRange(selection);
	const block = text.startsWith("```\n") && text.endsWith("\n```")
		? text.slice(4, -4).replace(/\n$/, "")
		: `\`\`\`\n${text}\n\`\`\``;
	editor.pushUndoStop();
	editor.executeEdits("fmt-code-block", [
		{ range: selection, text: block, forceMoveMarkers: true },
	]);
}

/** A clipboard value this app treats as a link target. */
export const URL_LIKE = /^(?:(?:https?|file|tauri):\/\/|www\.)[^\s]{2,}$/i;

/**
 * Wraps the selection as `[label](url)` or `![alt](url)`.
 *
 * `url` is whatever the caller read from the clipboard; when it is absent the
 * parentheses are left empty and the caret lands between them, so the link can
 * be typed or pasted without retyping the brackets.
 *
 * The label is the selected text, kept selected afterwards: converting a word
 * into a link should not cost the reader its selection. A multi-line selection
 * becomes one label with its line breaks collapsed, because Markdown reads a
 * line break inside `[]` as a paragraph break.
 */
function insertWrappedLink(
	editor: EditingEditor,
	source: string,
	wrap: (label: string, url: string) => string,
	url: string | undefined,
) {
	const selection = editor.getSelection();
	const model = editor.getModel();
	if (!selection || !model) return;

	const selected = model.getValueInRange(selection).replace(/\s*\r?\n\s*/g, ' ');
	const target = url ?? '';
	const image = source === 'fmt-image';
	const replacement = wrap(selected, target);

	editor.pushUndoStop();
	editor.executeEdits(source, [
		{ range: selection, text: replacement, forceMoveMarkers: true },
	]);

	const start = selection.getStartPosition();
	const line = start.lineNumber;
	const column = start.column;
	// `[label]` opens one character in, `![alt]` two.
	const labelColumn = column + (image ? 2 : 1);

	if (selected) {
		editor.setSelection({
			startLineNumber: line,
			startColumn: labelColumn,
			endLineNumber: line,
			endColumn: labelColumn + selected.length,
		});
	} else if (!target) {
		// `![]()` has its caret waiting between the parentheses at 4, `[]()` at 3.
		editor.setPosition({ lineNumber: line, column: column + (image ? 4 : 3) });
	}
}

export function insertLink(editor: EditingEditor, url?: string) {
	insertWrappedLink(editor, 'fmt-link', (label, target) => `[${label}](${target})`, url);
}

export function insertImage(editor: EditingEditor, url?: string) {
	insertWrappedLink(editor, 'fmt-image', (label, target) => `![${label}](${target})`, url);
}
