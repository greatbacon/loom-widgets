<script lang="ts">
	import { Button, Dialog, Tabs } from 'svelte-ux';
	import {
		NUMISMATIC_REGIONS,
		type NumismaticItem,
		type NumismaticRegion
	} from '$lib/system/numismatics/numismatic';
	import NumismaticsCard from './NumismaticsCard.svelte';
	import NumismaticsForm from './NumismaticsForm.svelte';
	import { REGION_LABELS } from './numismaticsLabels';

	let { data }: { data: { items: NumismaticItem[]; canEdit: boolean; error: string | null } } =
		$props();

	let creating = $state(false);

	const tabs = $derived(
		NUMISMATIC_REGIONS.map((region) => ({
			value: region,
			label: `${REGION_LABELS[region]} (${data.items.filter((item) => item.region === region).length})`
		}))
	);

	// starts on the first region that has items
	let selected = $state<NumismaticRegion>(
		NUMISMATIC_REGIONS.find((region) => data.items.some((item) => item.region === region)) ??
			NUMISMATIC_REGIONS[0]
	);
	const visible = $derived(data.items.filter((item) => item.region === selected));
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

	<div class="w-full max-w-7xl">
		<Tabs options={tabs} bind:value={selected} classes={{ content: 'pt-4' }}>
			<svelte:fragment slot="content">
				<section class="flex w-full flex-col gap-4" aria-label={REGION_LABELS[selected]}>
					{#each visible as item (item.id)}
						<NumismaticsCard {item} canEdit={data.canEdit} />
					{:else}
						<p class="opacity-60">No items in this region</p>
					{/each}
				</section>
			</svelte:fragment>
		</Tabs>
	</div>
</div>

<!-- persistent: a stray click on the backdrop must not discard a half-filled form -->
<Dialog open={creating} persistent classes={{ dialog: 'w-full max-w-md max-h-[90dvh] mx-4' }}>
	<div slot="title">Add item</div>
	<div class="px-6 pb-4">
		<NumismaticsForm onDone={() => (creating = false)} />
	</div>
</Dialog>
