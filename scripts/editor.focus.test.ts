import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { focusEditorForTab } from '../src/lib/utils/focusEditor.js';

describe('editor focus after opening a document', () => {
	test('focuses the active editor after the view is ready', async () => {
		let resolveReady!: () => void;
		let focused = 0;
		const pending = focusEditorForTab('new', {
			ready: () => new Promise<void>((resolve) => { resolveReady = resolve; }),
			activeTabId: () => 'new',
			focus: () => { focused++; },
		});
		assert.equal(focused, 0);
		resolveReady();
		await pending;
		assert.equal(focused, 1);
	});

	test('does not steal focus when the user switches tabs during the update', async () => {
		let active = 'opened';
		let resolveReady!: () => void;
		let focused = false;
		const pending = focusEditorForTab(active, {
			ready: () => new Promise<void>((resolve) => { resolveReady = resolve; }),
			activeTabId: () => active,
			focus: () => { focused = true; },
		});
		active = 'another';
		resolveReady();
		await pending;
		assert.equal(focused, false);
	});
});
