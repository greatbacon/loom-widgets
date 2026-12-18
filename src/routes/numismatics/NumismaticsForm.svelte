<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { Button, TextField } from 'svelte-ux';
	import {
		CURRENCY_SYMBOLS,
		IMAGE_ACCEPT,
		IMAGE_SIDES,
		MAX_IMAGE_BYTES,
		NUMISMATIC_REGIONS,
		NUMISMATIC_TYPES,
		type ImageSide,
		type NumismaticItem,
		type NumismaticRegion,
		type NumismaticType
	} from '$lib/system/numismatics/numismatic';
	import { REGION_LABELS, SIDE_LABELS, TYPE_LABELS } from './numismaticsLabels';
	import { numismaticsRequest } from './numismaticsRequests';

	let { item, onDone }: { item?: NumismaticItem; onDone: () => void } = $props();

	/** kept after a create, so retrying a failed upload does not create a second item */
	let savedId = $state(item?.id ?? null);
	let title = $state(item?.title ?? '');
	let type = $state<NumismaticType>(item?.type ?? 'coin');
	let region = $state<NumismaticRegion>(item?.region ?? 'americas');
	let code = $state(item?.code ?? '');
	let value = $state(item?.value ?? '');
	let issued = $state(item?.issued ?? '');
	let description = $state(item?.description ?? '');
	let link = $state(item?.link ?? '');
	let codeInput = $state<HTMLInputElement | HTMLTextAreaElement | null>(null);
	let imageInputs = $state<Partial<Record<ImageSide, HTMLInputElement>>>({});
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	const listId = `currency-codes-${Math.random().toString(36).slice(2)}`;

	$effect(() => {
		codeInput?.setAttribute('list', listId);
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading || !title.trim() || !code?.trim()) return;

		const files = IMAGE_SIDES.flatMap((side) => {
			const file = imageInputs[side]?.files?.[0];
			return file ? [{ side, file }] : [];
		});
		const oversize = files.find(({ file }) => file.size > MAX_IMAGE_BYTES);
		if (oversize) {
			errorMessage = `${SIDE_LABELS[oversize.side]} image is too large (the limit is ${MAX_IMAGE_BYTES / 1024 / 1024} MB)`;
			return;
		}

		loading = true;
		errorMessage = null;
		// an emptied text field can be null
		const fields = {
			title,
			type,
			region,
			code,
			value: value ?? '',
			issued: issued ?? '',
			description: description ?? '',
			link: link ?? ''
		};
		const saved = savedId
			? await numismaticsRequest<NumismaticItem>(`/numismatics/${savedId}`, 'PATCH', fields)
			: await numismaticsRequest<NumismaticItem>('/numismatics', 'POST', fields);
		if (!saved.ok) {
			errorMessage = saved.error;
			loading = false;
			return;
		}
		savedId = saved.data.id;

		let uploadError: string | null = null;
		for (const { side, file } of files) {
			const form = new FormData();
			form.set('image', file);
			const uploaded = await numismaticsRequest(
				`/numismatics/${savedId}/image/${side}`,
				'PUT',
				form
			);
			if (!uploaded.ok) {
				uploadError = `${SIDE_LABELS[side]}: ${uploaded.error}`;
				break;
			}
		}

		await invalidateAll();
		loading = false;
		if (uploadError) {
			errorMessage = uploadError;
			return;
		}
		onDone();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form
	class="flex w-full flex-col gap-2"
	onsubmit={submit}
	onkeydown={(event) => {
		if (event.key === 'Escape' && !loading) onDone();
	}}
>
	<TextField label="Title" bind:value={title} required />
	<label class="flex flex-col gap-1 text-sm">
		Type
		<select class="rounded border border-surface-content/30 bg-surface-100 p-2" bind:value={type}>
			{#each NUMISMATIC_TYPES as option (option)}
				<option value={option}>{TYPE_LABELS[option]}</option>
			{/each}
		</select>
	</label>
	<label class="flex flex-col gap-1 text-sm">
		Region
		<select class="rounded border border-surface-content/30 bg-surface-100 p-2" bind:value={region}>
			{#each NUMISMATIC_REGIONS as option (option)}
				<option value={option}>{REGION_LABELS[option]}</option>
			{/each}
		</select>
	</label>
	<TextField
		label="Currency code"
		bind:value={code}
		bind:inputEl={codeInput}
		maxlength={3}
		required
	/>
	<datalist id={listId}>
		{#each Object.keys(CURRENCY_SYMBOLS) as known (known)}
			<option value={known}></option>
		{/each}
	</datalist>
	<TextField label="Value" bind:value />
	<TextField label="Issued" bind:value={issued} />
	<TextField label="Description" bind:value={description} multiline />
	<TextField label="Link" bind:value={link} />
	{#each IMAGE_SIDES as side (side)}
		<label class="flex flex-col gap-1 text-sm">
			{SIDE_LABELS[side]}
			<input
				type="file"
				accept={IMAGE_ACCEPT}
				class="file:mr-3 file:cursor-pointer file:rounded file:border file:border-primary file:bg-primary/10 file:px-4 file:py-2 file:font-medium file:text-primary hover:file:bg-primary/20"
				bind:this={imageInputs[side]}
			/>
		</label>
	{/each}
	<div class="flex gap-2">
		<Button type="submit" variant="fill" color="primary" {loading} disabled={loading}>
			{item ? 'Save' : 'Create'}
		</Button>
		<Button type="button" disabled={loading} on:click={onDone}>Cancel</Button>
	</div>
	{#if errorMessage}
		<p class="text-error text-sm">{errorMessage}</p>
	{/if}
</form>
