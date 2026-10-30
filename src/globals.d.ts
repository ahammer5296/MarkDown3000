declare module 'katex/contrib/auto-render';
declare module 'katex/contrib/mhchem';
declare module 'highlightjs-svelte';
// The package's `browser` field points at a build that expects a global `hljs`,
// which Vite's dependency pre-bundling does not provide; the ESM entry takes it
// as an argument instead.
declare module 'highlightjs-svelte/dist/index.mjs';
