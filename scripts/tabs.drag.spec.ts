import assert from 'node:assert/strict';
import { flushSync, mount, unmount } from 'svelte';
import { test, vi } from 'vitest';

const emit = vi.fn(() => Promise.resolve());
vi.mock('../src/lib/windowEvents.js', () => ({ emitToWindow: emit }));

(window as any).__TAURI_INTERNALS__ = {
	metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
	invoke: (cmd: string) => Promise.resolve(cmd === 'get_os_type' ? 'windows' : null),
};

const { tabManager } = await import('../src/lib/stores/tabs.svelte.js');
const { default: TabList } = await import('../src/lib/components/TabList.svelte');

test('dragging a tab out of the strip requests its transfer on release', async () => {
	tabManager.closeAll();
	tabManager.addNewTab();
	const tabId = tabManager.activeTabId;
	tabManager.addNewTab();
	const host = document.createElement('div');
	document.body.append(host);
	const component = mount(TabList, { target: host, props: { onnewTab: () => {} } });
	flushSync();
	const strip = host.querySelector<HTMLElement>('.tab-list-container')!;
	const tab = host.querySelector<HTMLElement>('.tab-item-wrapper')!;
	strip.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 30, right: 500, bottom: 30, x: 0, y: 0, toJSON() {} });
	const capture = vi.fn();
	strip.setPointerCapture = capture;
	strip.hasPointerCapture = () => false;
	const pointer = (type: string, x: number, y: number) => {
		const event = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
		Object.defineProperty(event, 'pointerId', { value: 1 });
		return event;
	};
	try {
		tab.dispatchEvent(pointer('pointerdown', 30, 15));
		window.dispatchEvent(pointer('pointermove', 30, 100));
		assert.equal(emit.mock.calls.length, 0);
		window.dispatchEvent(pointer('pointerup', 30, 100));
		assert.deepEqual(emit.mock.calls[0], ['main', 'menu-tab-detach', tabId]);
		assert.equal(capture.mock.calls.length, 1);
	} finally {
		await unmount(component);
		host.remove();
		tabManager.closeAll();
	}
});
