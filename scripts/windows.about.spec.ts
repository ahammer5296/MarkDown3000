import assert from 'node:assert/strict';
import { flushSync, mount, unmount } from 'svelte';
import { test, vi } from 'vitest';

const openUrl = vi.hoisted(() => vi.fn(async (_url: string) => {}));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl }));
(window as any).__TAURI_INTERNALS__ = {
	metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
	invoke: (cmd: string) => Promise.resolve(cmd === 'get_os_type' ? 'windows' : null),
};
const { default: AboutDialog } = await import('../src/lib/components/AboutDialog.svelte');

test('about identifies the independent project and links to each source', async () => {
	const target = document.createElement('div');
	document.body.append(target);
	let closed = false;
	const instance = mount(AboutDialog, { target, props: { show: true, onclose: () => { closed = true; } }, intro: false });
	flushSync();
	try {
		assert.match(target.textContent!, /independent/i);
		const links = [...target.querySelectorAll<HTMLButtonElement>('.about-link')];
		assert.deepEqual(links.map((link) => link.textContent), ['MarkDown3000', 'Markpad', 'MacDown 3000']);
		for (const link of links) link.click();
		assert.deepEqual(openUrl.mock.calls.map(([url]) => url), [
			'https://github.com/ahammer5296/MarkDown3000',
			'https://github.com/sftwrdotdev/Markpad',
			'https://github.com/schuyler/macdown3000',
		]);
		target.querySelector<HTMLButtonElement>('.modal-btn.primary')!.click();
		assert.equal(closed, true);
	} finally {
		await unmount(instance);
		target.remove();
	}
});
