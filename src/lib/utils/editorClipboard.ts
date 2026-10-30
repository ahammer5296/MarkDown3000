import type * as Monaco from 'monaco-editor';
import { clipboardTextForSelection, insertImage, insertLink, insertTextAtCursor, URL_LIKE } from './editorEdits.js';
import { documentParentDir, imageEmbed, resolveImageDirectory } from './imageEmbed.js';
import { commands } from '../bindings.js';

/**
 * What the editor's clipboard and drop handlers reach: the editor and the
 * Monaco module (both assigned once Monaco has loaded, hence getters), the
 * active tab and the image settings.
 */
export type EditorClipboardDeps = {
	editor: () => Monaco.editor.IStandaloneCodeEditor;
	monaco: () => typeof Monaco;
	tabs: { readonly activeTab: { readonly path?: string } | null | undefined };
	settings: { readonly imageDirectory: string; readonly macosImageScaling: boolean };
};

/**
 * Cut, copy and paste — one implementation each, reached from the keyboard
 * and from the context menu alike.
 *
 * All three go through Rust (`arboard`) rather than through the webview's
 * `navigator.clipboard`, which is the only thing that works everywhere:
 * wry leaves the webview's clipboard permission off by default, and turning
 * it on does not help — tauri-apps/tauri#12007 is open on exactly this, and
 * the official answer is the clipboard plugin, which is the same Rust route
 * Markpad already had for ⌘V. Verified by hand on Windows: with the wry
 * permission enabled, the webview's own paste still does nothing.
 *
 * Six entry points, three functions. Before this there were six
 * implementations: ⌘X was the browser's, ⌘C and ⌘V were ours, and the three
 * menu items were Monaco's — of which Paste could not work in a webview at
 * all (#207) and Cut and Copy are dead on Linux, where the same wry default
 * gates `set_javascript_can_access_clipboard`.
 *
 * What cut and copy take: `clipboardTextForSelection` in utils/editorEdits.ts.
 */
/**
 * Ctrl/Cmd+V: the clipboard's text, and nothing else.
 *
 * MarkDown3000 keeps paste plain by design. This used to linkify a pasted URL,
 * wrap a selection in `[]()`, save a clipboard image and copy a copied file —
 * four transformations the reader did not ask for. Links and images have their
 * own commands now (`fmt-link`, `fmt-image`), and paste only inserts text.
 */
export async function pasteFromClipboard(deps: EditorClipboardDeps) {
	const editor = deps.editor();
	// Focus first, as `runEditorAction` does, and for the same reason: this
	// runs from the context menu as well as from Ctrl+V, and a menu item
	// leaves the focus on itself.
	editor?.focus();
	try {
		const rawText = await commands.clipboardReadText().catch(() => "");
		if (!rawText) return;
		const model = editor.getModel();
		if (!model) return;
		const selections = editor.getSelections() ?? [];
		if (selections.length === 0) return;
		// Every edit below is a paste, and a paste is its own undo step:
		// `executeEdits` appends to the step typing left open, so without this
		// one Ctrl+Z takes back the paste AND the words before it.
		editor.pushUndoStop();
		editor.executeEdits(
			"paste-text",
			selections.map((selection) => ({
				range: selection,
				text: rawText,
				forceMoveMarkers: true,
			})),
		);
	} catch (err) {
		console.error("Paste failed:", err);
	}
}

/** The clipboard's text when it is a bare link target, otherwise nothing. */
async function clipboardLinkTarget(): Promise<string | undefined> {
	const text = (await commands.clipboardReadText().catch(() => "")).trim();
	return URL_LIKE.test(text) ? text : undefined;
}

/**
 * Ctrl/Cmd+K and Ctrl/Cmd+Shift+K: make a link out of the selection.
 *
 * The URL comes from the clipboard when it holds one; otherwise the
 * parentheses are left empty for the reader to fill in.
 */
export async function insertLinkFromClipboard(deps: EditorClipboardDeps) {
	const editor = deps.editor();
	if (!editor) return;
	editor.focus();
	insertLink(editor, await clipboardLinkTarget());
}

/**
 * Ctrl/Cmd+Shift+I: make an image out of the selection.
 *
 * A URL on the clipboard is the destination. Failing that, an image on the
 * clipboard (a screenshot) is written beside the document and linked, as paste
 * used to do. Failing both, `![]()` is inserted with the caret in the parens.
 */
export async function insertImageFromClipboard(deps: EditorClipboardDeps) {
	const editor = deps.editor();
	if (!editor) return;
	editor.focus();

	const url = await clipboardLinkTarget();
	if (url) {
		insertImage(editor, url);
		return;
	}

	const model = editor.getModel();
	const tabPath = deps.tabs.activeTab?.path;
	const parentDir = tabPath ? documentParentDir(tabPath) : null;
	if (tabPath && parentDir !== null && model) {
		const imgDirName = resolveImageDirectory(deps.settings.imageDirectory, tabPath);
		const base64Image = await commands
			.clipboardReadImage(deps.settings.macosImageScaling)
			.catch(() => null);
		if (base64Image) {
			const filename = `paste_${Date.now()}.png`;
			const relPath = await commands.saveImage(parentDir, filename, base64Image, imgDirName);
			// A tab switch during the write would put the link in another document.
			if (editor.getModel() !== model) return;
			insertTextAtCursor(editor, imageEmbed(relPath));
			return;
		}
	}

	insertImage(editor);
}

export async function copyToClipboard(deps: EditorClipboardDeps) {
	const editor = deps.editor();
	const monaco = deps.monaco();
	editor?.focus();
	const { text } = clipboardTextForSelection(editor, monaco);
	if (text) await commands.clipboardWriteText(text).catch(console.error);
}

export async function cutToClipboard(deps: EditorClipboardDeps) {
	const editor = deps.editor();
	const monaco = deps.monaco();
	editor?.focus();
	const { text, range } = clipboardTextForSelection(editor, monaco);
	if (!text || !range || !editor) return;
	const model = editor.getModel();
	await commands.clipboardWriteText(text).catch(console.error);
	// `range` is in this model's coordinates; after a tab switch it would
	// delete text from the other document.
	if (editor.getModel() !== model) return;
	editor.pushUndoStop();
	editor.executeEdits('cut', [{ range, text: '', forceMoveMarkers: true }]);
}

export async function handleDroppedFile(deps: EditorClipboardDeps, path: string, x: number, y: number) {
	const editor = deps.editor();
	const monaco = deps.monaco();
	if (!editor || !deps.tabs.activeTab?.path) return;

	const target = (editor as any).getTargetAtClientPoint(x, y);
	const position = target?.position || editor.getPosition();
	if (!position) return;

	const tabPath = deps.tabs.activeTab.path;
	const parentDir = documentParentDir(tabPath);
	if (parentDir === null) return;
	const dropModel = editor.getModel();

	try {
		const imgDirName = resolveImageDirectory(
			deps.settings.imageDirectory,
			tabPath,
		);
		const relPath = await commands.copyFileToImg(path, parentDir, imgDirName);
		// As in `pasteFromClipboard`: a tab switch during the copy leaves the
		// file where it was copied and the link out of the other document.
		if (editor.getModel() !== dropModel) return;
		const embed = imageEmbed(relPath);

		editor.pushUndoStop();
		editor.executeEdits(
			"drop-image",
			[
				{
					range: new monaco.Range(
						position.lineNumber,
						position.column,
						position.lineNumber,
						position.column,
					),
					text: embed,
					forceMoveMarkers: true,
				},
			],
			[
				new monaco.Selection(
					position.lineNumber,
					position.column + embed.length,
					position.lineNumber,
					position.column + embed.length,
				),
			],
		);
	} catch (err) {
		console.error("Failed to copy dropped file:", err);
	}
}
