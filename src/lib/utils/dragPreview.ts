/** Keeps the external drag image in step with the pointer without queuing moves. */
export function createDragPreview(deps: {
	create: () => Promise<unknown>;
	move: (visible: boolean) => Promise<unknown>;
	destroy: () => Promise<unknown>;
	onError: (error: unknown) => void;
}) {
	let ended = false;
	let visible = false;
	let pending: Promise<unknown> | null = null;
	let timer: ReturnType<typeof setInterval> | undefined;
	const ready = deps.create().then(() => true, (error) => { deps.onError(error); return false; });

	function refresh() {
		if (ended || pending) return;
		pending = deps.move(visible).catch(deps.onError).finally(() => { pending = null; });
	}
	void ready.then((created) => {
		if (!created || ended) return;
		refresh();
		timer = setInterval(refresh, 32);
	});
	return {
		update(isOutside: boolean) { visible = isOutside; refreshWhenReady(); },
		async end() {
			ended = true;
			clearInterval(timer);
			if (!(await ready)) return;
			if (pending) await pending;
			await deps.destroy().catch(deps.onError);
		},
	};
	function refreshWhenReady() {
		void ready.then((created) => { if (created) refresh(); });
	}
}
