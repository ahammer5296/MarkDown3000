import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDragPreview } from '../src/lib/utils/dragPreview.js';

test('the preview follows the latest visibility after its window is ready', async () => {
	let resolveCreate!: () => void;
	const moves: boolean[] = [];
	let destroyed = 0;
	const preview = createDragPreview({
		create: () => new Promise<void>((resolve) => { resolveCreate = resolve; }),
		move: async (visible) => { moves.push(visible); },
		destroy: async () => { destroyed++; },
		onError: (error) => { throw error; },
	});
	preview.update(true);
	resolveCreate();
	await new Promise<void>((resolve) => setImmediate(resolve));
	assert.deepEqual(moves, [true]);
	await preview.end();
	assert.equal(destroyed, 1);
});

test('releasing before the preview window is created still destroys it', async () => {
	let resolveCreate!: () => void;
	let moves = 0;
	let destroyed = 0;
	const preview = createDragPreview({
		create: () => new Promise<void>((resolve) => { resolveCreate = resolve; }),
		move: async () => { moves++; },
		destroy: async () => { destroyed++; },
		onError: (error) => { throw error; },
	});
	preview.update(true);
	const ended = preview.end();
	resolveCreate();
	await ended;
	assert.equal(moves, 0);
	assert.equal(destroyed, 1);
});
