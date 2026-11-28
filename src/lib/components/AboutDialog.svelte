<script lang="ts">
	import { openUrl } from '@tauri-apps/plugin-opener';
	import { settings } from '../stores/settings.svelte.js';
	import { t } from '../utils/i18n.js';
	import Modal from './Modal.svelte';

	let { show, onclose } = $props<{ show: boolean; onclose: () => void }>();
	const projects = [
		{ label: 'MarkDown3000', url: 'https://github.com/ahammer5296/MarkDown3000' },
		{ label: 'Markpad', url: 'https://github.com/sftwrdotdev/Markpad' },
		{ label: 'MacDown 3000', url: 'https://github.com/schuyler/macdown3000' },
	];
</script>

<Modal {show} title={t('about.title', settings.language)} message={t('about.description', settings.language)}
	confirmLabel={t('common.close', settings.language)} dismissOnly={true} onconfirm={onclose} oncancel={onclose}>
	<p>{t('about.origins', settings.language)}</p>
	<p>{t('about.independence', settings.language)}</p>
	<p>{t('about.links', settings.language)}:</p>
	{#each projects as project}
		<button class="about-link" onclick={() => openUrl(project.url).catch(console.error)}>{project.label}</button>
	{/each}
</Modal>

<style>
	.about-link {
		border: 0;
		padding: 4px 14px 4px 0;
		background: none;
		color: var(--color-accent-fg);
		cursor: pointer;
		font: inherit;
		text-decoration: underline;
	}
</style>
