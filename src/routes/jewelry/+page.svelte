<script lang="ts">
	import { Button, Dialog } from 'svelte-ux';
	import type { JewelryPiece } from '$lib/system/jewelry/jewelry';
	import JewelryCard from './JewelryCard.svelte';
	import JewelryForm from './JewelryForm.svelte';

	let { data }: { data: { pieces: JewelryPiece[]; canEdit: boolean; error: string | null } } =
		$props();

	let creating = $state(false);
</script>

<div class="flex flex-col items-center gap-4 p-6">
	<h1 class="text-2xl font-bold">Jewelry</h1>

	{#if data.canEdit}
		<div class="w-full max-w-7xl">
			<Button variant="fill" color="primary" on:click={() => (creating = true)}>Add piece</Button>
		</div>
	{/if}

	{#if data.error}
		<p class="text-error">{data.error}</p>
	{:else if data.pieces.length === 0}
		<p class="opacity-60">No pieces yet</p>
	{/if}

	<div class="flex w-full max-w-7xl flex-col gap-4">
		{#each data.pieces as piece (piece.id)}
			<JewelryCard {piece} canEdit={data.canEdit} />
		{/each}
	</div>
</div>

<!-- persistent: a stray click on the backdrop must not discard a half-filled form -->
<Dialog open={creating} persistent classes={{ dialog: 'w-full max-w-md max-h-[90dvh] mx-4' }}>
	<div slot="title">Add piece</div>
	<div class="px-6 pb-4">
		<JewelryForm onDone={() => (creating = false)} />
	</div>
</Dialog>
