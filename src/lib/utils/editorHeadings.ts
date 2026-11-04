import type * as Monaco from 'monaco-editor';

import type { HeadingAnchor } from './headingCompletion.js';

/**
 * How much taller each heading level is drawn in the editor, H1 first.
 *
 * Monaco has no per-line font size: `IModelDecorationOptions.fontSize` exists in
 * its types but neither renderer applies it (it only feeds the hidden textarea
 * and the "variable font" slow path). A CSS `font-size` on a line's spans does
 * change the glyphs, but it also changes their advance, and Monaco lays out the
 * caret, selections, mouse targets and soft wraps from the ORIGINAL measured
 * width — the further right the reader goes on a heading, the further the carets
 * drift from the letters.
 *
 * So the enlargement is vertical only: the line's text is scaled along Y and the
 * line box is made taller by the same factor. Width stays byte-for-byte the
 * width Monaco measured, which is what keeps every horizontal hit test, wrap
 * point and scroll position on the character they look like they are on.
 *
 * H6 is 1: at body size it is still told apart from prose by the semantic
 * layer's colour and weight, and a line height nobody asked for would only add
 * air.
 */
export const HEADING_SCALES: readonly number[] = [1.9, 1.55, 1.32, 1.16, 1.06, 1];

/**
 * `IModelDecorationOptions.lineHeight` is capped by Monaco at 300px. Past that
 * a custom height can only SHRINK a heading line, so the scale is capped with
 * it instead: at an extreme zoom a heading stops growing rather than growing
 * into the lines around it.
 */
export const MAX_HEADING_LINE_HEIGHT = 300;

/** The multiplier for a heading level, or 1 for a level outside 1–6. */
export function headingScale(level: number): number {
	return level >= 1 && level <= HEADING_SCALES.length ? HEADING_SCALES[level - 1] : 1;
}

/**
 * `headingScale`, clamped so the line height it asks for is one Monaco can
 * actually apply. 1 means "leave this line at body size".
 */
export function effectiveHeadingScale(level: number, baseLineHeight: number): number {
	const scale = headingScale(level);
	if (scale <= 1 || !(baseLineHeight > 0) || baseLineHeight >= MAX_HEADING_LINE_HEIGHT) return 1;
	return Math.min(scale, MAX_HEADING_LINE_HEIGHT / baseLineHeight);
}

/** One heading line's decoration, in the terms both the editor and CSS need. */
export type HeadingDecorationSpec = {
	line: number;
	level: number;
	/** The vertical scale written to CSS; it always matches `lineHeight`. */
	scale: number;
	/** The line box height in pixels, at least one pixel taller than the body line. */
	lineHeight: number;
};

/**
 * The heading lines that get a decoration, from the same anchors the table of
 * contents, link completion and folding use.
 *
 * Anchors rather than a second regex over the buffer: they came out of comrak,
 * so `#` inside a fenced block, front matter and indented code is already not a
 * heading. Levels outside 1–6 and lines past the end of the buffer (a stale
 * answer while Rust was parsing) are dropped here.
 */
export function headingDecorationSpecs(
	anchors: readonly HeadingAnchor[],
	lineCount: number,
	baseLineHeight: number,
): HeadingDecorationSpec[] {
	const specs: HeadingDecorationSpec[] = [];

	for (const anchor of anchors) {
		if (anchor.line < 1 || anchor.line > lineCount) continue;

		const scale = effectiveHeadingScale(anchor.level, baseLineHeight);
		if (scale <= 1) continue;

		const lineHeight = Math.min(
			MAX_HEADING_LINE_HEIGHT,
			Math.round(baseLineHeight * scale),
		);
		if (lineHeight <= baseLineHeight) continue;

		specs.push({ line: anchor.line, level: anchor.level, scale, lineHeight });
	}

	return specs;
}

export type HeadingDecorationsDeps = {
	editor: Monaco.editor.IStandaloneCodeEditor;
	monaco: typeof Monaco;
	/** This document's outline, already cached per model version. */
	outline: (model: Monaco.editor.ITextModel) => Promise<{ anchors: HeadingAnchor[] }>;
};

/** How long after the last keystroke the outline is asked again. */
const CONTENT_CHANGE_DELAY = 120;

/** The live switch a mount hands back to the settings effect. */
export type HeadingDecorations = {
	/** Draw headings at their level's size, or leave them at body size. */
	setEnabled: (enabled: boolean) => void;
	dispose: () => void;
};

/**
 * Keep the editor's heading lines decorated while the buffer changes.
 *
 * The decorations only describe a line's level; how that level looks is CSS in
 * `Editor.svelte`, driven by the `--md-heading-N-scale` properties this sets on
 * the editor's own DOM node. The properties are set here, next to the line
 * heights, so the two cannot disagree about the cap at high zoom.
 *
 * The outline is async and cached per model version. A parse that lands after
 * another edit, another model, or a teardown is discarded rather than painting
 * the old document's lines onto the new one.
 *
 * `setEnabled` is the settings switch: false clears every decoration, which is
 * exactly the editor before this feature existed — the semantic layer keeps
 * headings coloured and bold at the body's font size and line height.
 */
export function attachHeadingDecorations({
	editor,
	monaco,
	outline,
}: HeadingDecorationsDeps): HeadingDecorations {
	const decorations = editor.createDecorationsCollection();
	let timer: ReturnType<typeof setTimeout> | undefined;
	let generation = 0;
	let disposed = false;
	let enabled = true;

	const writeScaleProperties = (baseLineHeight: number) => {
		const dom = editor.getDomNode();
		if (!dom) return;
		for (let level = 1; level <= HEADING_SCALES.length; level += 1) {
			dom.style.setProperty(
				`--md-heading-${level}-scale`,
				String(effectiveHeadingScale(level, baseLineHeight)),
			);
		}
	};

	const apply = async () => {
		const model = editor.getModel();
		const current = ++generation;
		if (!enabled || !model) {
			decorations.clear();
			return;
		}

		const version = model.getVersionId();
		let anchors: HeadingAnchor[];
		try {
			anchors = (await outline(model)).anchors;
		} catch {
			// The fallback outline already answers with no anchors; a rejected
			// custom one must cost the headings, not the editor.
			anchors = [];
		}

		if (
			disposed ||
			!enabled ||
			current !== generation ||
			editor.getModel() !== model ||
			model.getVersionId() !== version
		) {
			// What arrived describes text that is no longer there. The edit that
			// replaced it has already scheduled the next attempt.
			return;
		}

		const baseLineHeight = editor.getOption(monaco.editor.EditorOption.lineHeight);
		writeScaleProperties(baseLineHeight);

		decorations.set(
			headingDecorationSpecs(anchors, model.getLineCount(), baseLineHeight).map((spec) => ({
				range: new monaco.Range(
					spec.line,
					1,
					spec.line,
					model.getLineMaxColumn(spec.line),
				),
				options: {
					isWholeLine: true,
					inlineClassName: `md-heading-${spec.level}`,
					lineHeight: spec.lineHeight,
				},
			})),
		);
	};

	const schedule = (delay: number) => {
		if (disposed || !enabled) return;
		if (timer !== undefined) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = undefined;
			void apply();
		}, delay);
	};

	const setEnabled = (value: boolean) => {
		if (disposed || enabled === value) return;
		enabled = value;

		// A parse already in flight answers for the old choice; the generation
		// bump makes it drop rather than repaint after the switch.
		generation += 1;
		if (timer !== undefined) {
			clearTimeout(timer);
			timer = undefined;
		}

		if (value) {
			schedule(0);
		} else {
			decorations.clear();
		}
	};

	const subscriptions = [
		// A model swap must be immediate: the other tab is already on screen.
		editor.onDidChangeModel(() => schedule(0)),
		// A heading is not restyled between keystrokes; waiting for the writer to
		// pause keeps Rust from parsing on every character.
		editor.onDidChangeModelContent(() => schedule(CONTENT_CHANGE_DELAY)),
		// The line height is derived from the font size and the zoom, so both
		// reach the caps and the scale properties through this event.
		editor.onDidChangeConfiguration((event) => {
			if (
				event.hasChanged(monaco.editor.EditorOption.lineHeight) ||
				event.hasChanged(monaco.editor.EditorOption.fontInfo)
			) {
				schedule(0);
			}
		}),
	];

	schedule(0);

	return {
		setEnabled,
		dispose: () => {
			disposed = true;
			if (timer !== undefined) clearTimeout(timer);
			for (const subscription of subscriptions) subscription.dispose();
			decorations.clear();
		},
	};
}
