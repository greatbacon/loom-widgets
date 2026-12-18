<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button } from 'svelte-ux';
	import IconMdiPencil from '~icons/mdi/pencil';
	import IconMdiDelete from '~icons/mdi/delete';
	import {
		CURRENCY_SYMBOLS,
		IMAGE_SIDES,
		type NumismaticItem
	} from '$lib/system/numismatics/numismatic';
	import NumismaticsForm from './NumismaticsForm.svelte';
	import { TYPE_LABELS } from './numismaticsLabels';
	import { numismaticsRequest } from './numismaticsRequests';

	let { item, canEdit }: { item: NumismaticItem; canEdit: boolean } = $props();

	let editing = $state(false);
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	const images = $derived(
		IMAGE_SIDES.map((side) => {
			const file = item[`${side}_image`];
			return {
				side,
				url: file ? resolve('/numismatics/images/[file]', { file }) : null
			};
		})
	);

	const subtitle = $derived.by(() => {
		const price = [item.code, CURRENCY_SYMBOLS[item.code], item.value].filter(Boolean).join(' ');
		return item.issued ? `${price} -- Issued in ${item.issued}` : price;
	});

	async function remove() {
		if (loading) return;
		if (!confirm(`Delete "${item.title}"? Both images are removed permanently.`)) return;
		loading = true;
		errorMessage = null;
		const result = await numismaticsRequest(`/numismatics/${item.id}`, 'DELETE');
		if (result.ok) await invalidateAll();
		else errorMessage = result.error;
		loading = false;
	}
</script>

<article
	class="w-full rounded-lg border border-surface-content/20 bg-surface-100 p-4"
	aria-label={item.title}
>
	{#if editing}
		<NumismaticsForm {item} onDone={() => (editing = false)} />
	{:else}
		{#if canEdit}
			<div class="float-right flex gap-1">
				<Button
					icon={IconMdiPencil}
					size="sm"
					aria-label="Edit item"
					disabled={loading}
					on:click={() => {
						errorMessage = null;
						editing = true;
					}}
				/>
				<Button
					icon={IconMdiDelete}
					size="sm"
					aria-label="Delete item"
					disabled={loading}
					on:click={remove}
				/>
			</div>
		{/if}
		<div class="flex flex-wrap gap-2">
			{#each images as { side, url } (side)}
				{#if url}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- built with resolve() above -->
					<a href={url} target="_blank" rel="noopener" class="inline-block">
						<img
							src={url}
							alt="{item.title} {side}"
							loading="lazy"
							class="h-auto max-h-[200px] w-auto max-w-[min(400px,100%)]"
						/>
					</a>
				{:else}
					<div
						class="flex h-[200px] w-[200px] items-center justify-center rounded border border-dashed border-surface-content/30 text-sm opacity-60"
					>
						No {side} image
					</div>
				{/if}
			{/each}
		</div>
		<h2 class="mt-2 text-2xl font-bold">{item.title}</h2>
		<p class="text-xs uppercase opacity-60">{TYPE_LABELS[item.type]}</p>
		<p class="text-lg">{subtitle}</p>
		{#if item.description}
			<p class="mt-2 whitespace-pre-wrap">{item.description}</p>
		{/if}
		{#if item.link}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link, validated as http(s) -->
			<a href={item.link} target="_blank" rel="noopener noreferrer" class="text-primary underline">
				Learn more
			</a>
		{/if}
	{/if}
	{#if errorMessage}
		<p class="text-error text-sm">{errorMessage}</p>
	{/if}
</article>
