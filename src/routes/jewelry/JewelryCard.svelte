<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button } from 'svelte-ux';
	import IconMdiPencil from '~icons/mdi/pencil';
	import IconMdiDelete from '~icons/mdi/delete';
	import type { JewelryPiece } from '$lib/system/jewelry/jewelry';
	import JewelryForm from './JewelryForm.svelte';
	import { TYPE_LABELS } from './jewelryLabels';
	import { jewelryRequest } from './jewelryRequests';

	let { piece, canEdit }: { piece: JewelryPiece; canEdit: boolean } = $props();

	let editing = $state(false);
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	const photoUrl = $derived(
		piece.thumbnail ? resolve('/jewelry/photos/[file]', { file: piece.thumbnail }) : null
	);

	async function remove() {
		if (loading) return;
		if (!confirm(`Delete "${piece.title}"? Its photo is removed permanently.`)) return;
		loading = true;
		errorMessage = null;
		const result = await jewelryRequest(`/jewelry/${piece.id}`, 'DELETE');
		if (result.ok) await invalidateAll();
		else errorMessage = result.error;
		loading = false;
	}
</script>

<article
	class="w-full rounded-lg border border-surface-content/20 bg-surface-100 p-4"
	aria-label={piece.title}
>
	{#if editing}
		<JewelryForm {piece} onDone={() => (editing = false)} />
	{:else}
		{#if canEdit}
			<div class="float-right flex gap-1">
				<Button
					icon={IconMdiPencil}
					size="sm"
					aria-label="Edit piece"
					disabled={loading}
					on:click={() => {
						errorMessage = null;
						editing = true;
					}}
				/>
				<Button
					icon={IconMdiDelete}
					size="sm"
					aria-label="Delete piece"
					disabled={loading}
					on:click={remove}
				/>
			</div>
		{/if}
		{#if photoUrl}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- built with resolve() above -->
			<a href={photoUrl} target="_blank" rel="noopener" class="inline-block">
				<img
					src={photoUrl}
					alt={piece.title}
					loading="lazy"
					class="h-auto max-h-[200px] w-auto max-w-[min(400px,100%)]"
				/>
			</a>
		{:else}
			<div
				class="flex h-[200px] w-full max-w-[400px] items-center justify-center rounded border border-dashed border-surface-content/30 text-sm opacity-60"
			>
				No photo
			</div>
		{/if}
		<h2 class="mt-2 text-2xl font-bold">{piece.title}</h2>
		<p class="text-xs uppercase opacity-60">{TYPE_LABELS[piece.type]}</p>
		{#if piece.orig_owner}
			<p class="text-lg">First acquired by {piece.orig_owner}</p>
		{/if}
		{#if piece.made}
			<p class="text-lg">Estimated made in {piece.made}</p>
		{/if}
		{#if piece.description}
			<p class="mt-2 whitespace-pre-wrap">{piece.description}</p>
		{/if}
	{/if}
	{#if errorMessage}
		<p class="text-error text-sm">{errorMessage}</p>
	{/if}
</article>
