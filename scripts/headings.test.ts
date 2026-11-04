import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { attachHeadingDecorations, effectiveHeadingScale, headingDecorationSpecs, headingScale, MAX_HEADING_LINE_HEIGHT } from '../src/lib/utils/editorHeadings.js';
import type { HeadingAnchor } from '../src/lib/utils/headingCompletion.js';

function anchor(line: number, level: number): HeadingAnchor {
	return { line, level, text: `heading ${line}`, slug: `heading-${line}` };
}

describe('editor heading sizes', () => {
	test('each heading level asks for less growth than the one above it', () => {
		const scales = [1, 2, 3, 4, 5].map((level) => headingScale(level));
		assert.deepEqual(scales, [...scales].sort((a, b) => b - a), 'H1 is the largest');
		assert.ok(scales[0] > scales[4], 'H1 is larger than H5');
		assert.equal(headingScale(6), 1, 'H6 stays at body size');
		assert.equal(headingScale(0), 1, 'a level outside the grammar is body size');
		assert.equal(headingScale(7), 1);
	});

	test('a base line height near Monaco\'s cap lowers the scale instead of shrinking the line', () => {
		assert.equal(effectiveHeadingScale(1, 20), 1.9);

		const capped = effectiveHeadingScale(1, 250);
		assert.equal(capped, MAX_HEADING_LINE_HEIGHT / 250);
		assert.ok(capped < 1.9, 'the scale came down to fit the cap');

		assert.equal(effectiveHeadingScale(1, 400), 1, 'a body line already past the cap cannot grow');
	});

	test('one whole-line spec per anchor, with the line height that goes with its scale', () => {
		const specs = headingDecorationSpecs(
			[anchor(1, 1), anchor(3, 2), anchor(5, 6)],
			6,
			21,
		);

		assert.deepEqual(specs, [
			{ line: 1, level: 1, scale: 1.9, lineHeight: 40 },
			{ line: 3, level: 2, scale: 1.55, lineHeight: 33 },
		]);
	});

	test('anchors outside the buffer, and levels the editor does not style, are dropped', () => {
		const specs = headingDecorationSpecs(
			[anchor(0, 1), anchor(2, 0), anchor(3, 7), anchor(4, 3), anchor(99, 2)],
			5,
			20,
		);

		assert.deepEqual(
			specs.map((spec) => spec.line),
			[4],
			'only the heading inside the buffer with a styleable level is decorated',
		);
	});

	test('the line height grows with the base line height, so zoom and font size carry through', () => {
		const [atTwenty] = headingDecorationSpecs([anchor(1, 1)], 1, 20);
		const [atThirty] = headingDecorationSpecs([anchor(1, 1)], 1, 30);

		assert.equal(atTwenty.lineHeight, 38);
		assert.equal(atThirty.lineHeight, 57);
		assert.equal(atTwenty.scale, atThirty.scale, 'the level multiplier itself does not depend on the font');
	});
});

describe('heading decoration switch', () => {
	test('turning heading sizes off clears the decorations, and on restores them', async () => {
		const batches: unknown[][] = [];
		let clears = 0;
		const model = {
			getVersionId: () => 1,
			getLineCount: () => 3,
			getLineMaxColumn: () => 12,
		};
		const disposable = { dispose() {} };
		const editor = {
			createDecorationsCollection: () => ({
				set: (items: unknown[]) => batches.push(items),
				clear: () => {
					clears += 1;
					batches.push([]);
				},
			}),
			getDomNode: () => ({ style: { setProperty() {} } }),
			getModel: () => model,
			getOption: () => 20,
			onDidChangeModel: () => disposable,
			onDidChangeModelContent: () => disposable,
			onDidChangeConfiguration: () => disposable,
		};
		const monaco = {
			editor: { EditorOption: { lineHeight: 1 } },
			Range: class {
				constructor(..._args: number[]) {}
			},
		};

		const headings = attachHeadingDecorations({
			editor: editor as never,
			monaco: monaco as never,
			outline: async () => ({ anchors: [anchor(1, 1)] }),
		});

		await new Promise((resolve) => setTimeout(resolve, 30));
		assert.equal(batches.at(-1)?.length, 1, 'the heading is decorated');

		headings.setEnabled(false);
		assert.equal(batches.at(-1)?.length, 0, 'the decoration is cleared');
		assert.ok(clears > 0);

		headings.setEnabled(true);
		await new Promise((resolve) => setTimeout(resolve, 30));
		assert.equal(batches.at(-1)?.length, 1, 'turning it back on restores the decoration');

		headings.dispose();
	});
});
