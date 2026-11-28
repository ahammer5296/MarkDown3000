/** Focus only if the document is still active after the UI has updated. */
export async function focusEditorForTab(
	tabId: string | null,
	deps: { ready: () => Promise<unknown>; activeTabId: () => string | null; focus: () => void },
): Promise<void> {
	if (!tabId) return;
	await deps.ready();
	if (deps.activeTabId() === tabId) deps.focus();
}
