export const MIN_PREVIEW_MAX_WIDTH = 640;
export const MAX_PREVIEW_MAX_WIDTH = 1600;
export const DEFAULT_PREVIEW_MAX_WIDTH = 880;
// MacDown fills the pane, so an install with no preference stored gets the
// unconstrained column. Only an explicit `false` narrows it back to the width
// above.
export const DEFAULT_PREVIEW_FULL_WIDTH = true;

export function normalizePreviewMaxWidth(value: unknown): number {
	if (value === null || value === '') return DEFAULT_PREVIEW_MAX_WIDTH;
	const parsed = typeof value === 'number' ? value : Number(value);
	if (!Number.isFinite(parsed)) return DEFAULT_PREVIEW_MAX_WIDTH;
	return Math.min(MAX_PREVIEW_MAX_WIDTH, Math.max(MIN_PREVIEW_MAX_WIDTH, Math.round(parsed)));
}

export function getPreviewContentWidth(value: unknown, isFullWidth: boolean): number | null {
	return isFullWidth ? null : normalizePreviewMaxWidth(value);
}

export function adjustPreviewMaxWidth(value: unknown, delta: number): number {
	return normalizePreviewMaxWidth(normalizePreviewMaxWidth(value) + delta);
}

export function getStoredPreviewFullWidth(value: string | null, legacyValue: string | null): boolean {
	const stored = value ?? legacyValue;
	return stored === null || stored === '' ? DEFAULT_PREVIEW_FULL_WIDTH : stored === 'true';
}
