import assert from 'node:assert/strict';
import { flushSync, mount, unmount } from 'svelte';
import { test } from 'vitest';

(window as any).__TAURI_INTERNALS__ = {
	metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
	invoke: (cmd: string) => Promise.resolve(cmd === 'get_os_type' ? 'windows' : null),
};
const { default: Modal } = await import('../src/lib/components/Modal.svelte');
const { default: FindBar } = await import('../src/lib/components/FindBar.svelte');

test('Ctrl+S saves from a dialog with the Russian layout', async () => {
	const host = document.createElement('div');
	document.body.append(host);
	let saved = 0;
	const component = mount(Modal, { target: host, props: {
		show: true, title: 'Save', message: '', showSave: true,
		onsave: () => { saved++; }, onconfirm: () => {}, oncancel: () => {},
	} });
	flushSync();
	const event = new KeyboardEvent('keydown', { key: 'ы', code: 'KeyS', ctrlKey: true, bubbles: true, cancelable: true });
	host.querySelector('[role="dialog"]')!.dispatchEvent(event);
	assert.equal(saved, 1);
	assert.equal(event.defaultPrevented, true);
	await unmount(component);
	host.remove();
});

test('Ctrl+G is handled by the find bar with the Russian layout', async () => {
	const host = document.createElement('div');
	document.body.append(host);
	const component = mount(FindBar, { target: host, props: { open: true, contentRoot: null, language: 'en' } });
	flushSync();
	const event = new KeyboardEvent('keydown', { key: 'п', code: 'KeyG', ctrlKey: true, bubbles: true, cancelable: true });
	host.querySelector('.find-input')!.dispatchEvent(event);
	assert.equal(event.defaultPrevented, true);
	await unmount(component);
	host.remove();
});
