<script lang="ts">
	import { Button, Dialog } from 'svelte-ux';
	import { NUMISMATIC_REGIONS, type NumismaticItem } from '$lib/system/numismatics/numismatic';
	import NumismaticsCard from './NumismaticsCard.svelte';
	import NumismaticsForm from './NumismaticsForm.svelte';
	import { REGION_LABELS } from './numismaticsLabels';

	let { data }: { data: { items: NumismaticItem[]; canEdit: boolean; error: string | null } } =
		$props();

	let creating = $state(false);

	const sections = $derived(
		NUMISMATIC_REGIONS.map((region) => ({
			region,
			items: data.items.filter((item) => item.region === region)
		})).filter((section) => section.items.length > 0)
	);
</script>

<div class="flex flex-col items-center gap-4 p-6">
	<h1 class="text-2xl font-bold">Numismatics</h1>

	{#if data.canEdit}
		<div class="w-full max-w-7xl">
			<Button variant="fill" color="primary" on:click={() => (creating = true)}>Add item</Button>
		</div>
	{/if}

	{#if data.error}
		<p class="text-error">{data.error}</p>
	{:else if data.items.length === 0}
		<p class="opacity-60">No items yet</p>
	{/if}

	{#each sections as section (section.region)}
		<section class="flex w-full max-w-7xl flex-col gap-4">
			<h2 class="text-xl font-bold">{REGION_LABELS[section.region]}</h2>
			{#each section.items as item (item.id)}
				<NumismaticsCard {item} canEdit={data.canEdit} />
			{/each}
		</section>
	{/each}
</div>

<!-- persistent: a stray click on the backdrop must not discard a half-filled form -->
<Dialog open={creating} persistent classes={{ dialog: 'w-full max-w-md max-h-[90dvh] mx-4' }}>
	<div slot="title">Add item</div>
	<div class="px-6 pb-4">
		<NumismaticsForm onDone={() => (creating = false)} />
	</div>
</Dialog>
