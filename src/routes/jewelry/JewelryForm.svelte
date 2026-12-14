<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { Button, TextField } from 'svelte-ux';
	import {
		JEWELRY_TYPES,
		MAX_PHOTO_BYTES,
		PHOTO_ACCEPT,
		type JewelryPiece,
		type JewelryType
	} from '$lib/system/jewelry/jewelry';
	import { TYPE_LABELS } from './jewelryLabels';
	import { jewelryRequest } from './jewelryRequests';

	let { piece, onDone }: { piece?: JewelryPiece; onDone: () => void } = $props();

	/** kept after a create, so retrying a failed upload does not create a second piece */
	let savedId = $state(piece?.id ?? null);
	let title = $state(piece?.title ?? '');
	let type = $state<JewelryType>(piece?.type ?? 'ring');
	let description = $state(piece?.description ?? '');
	let origOwner = $state(piece?.orig_owner ?? '');
	let currentOwner = $state(piece?.current_owner ?? '');
	let made = $state(piece?.made ?? '');
	let photoInput = $state<HTMLInputElement>();
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading || !title.trim()) return;

		const photo = photoInput?.files?.[0];
		if (photo && photo.size > MAX_PHOTO_BYTES) {
			errorMessage = `Photo is too large (the limit is ${MAX_PHOTO_BYTES / 1024 / 1024} MB)`;
			return;
		}

		loading = true;
		errorMessage = null;
		// an emptied text field can be null
		const fields = {
			title,
			type,
			description: description ?? '',
			orig_owner: origOwner ?? '',
			current_owner: currentOwner ?? '',
			made: made ?? ''
		};
		const saved = savedId
			? await jewelryRequest<JewelryPiece>(`/jewelry/${savedId}`, 'PATCH', fields)
			: await jewelryRequest<JewelryPiece>('/jewelry', 'POST', fields);
		if (!saved.ok) {
			errorMessage = saved.error;
			loading = false;
			return;
		}
		savedId = saved.data.id;

		let uploadError: string | null = null;
		if (photo) {
			const form = new FormData();
			form.set('photo', photo);
			const uploaded = await jewelryRequest(`/jewelry/${savedId}/photo`, 'PUT', form);
			if (!uploaded.ok) uploadError = uploaded.error;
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
			{#each JEWELRY_TYPES as value (value)}
				<option {value}>{TYPE_LABELS[value]}</option>
			{/each}
		</select>
	</label>
	<TextField label="Description" bind:value={description} multiline />
	<TextField label="Original owner" bind:value={origOwner} />
	<TextField label="Current owner" bind:value={currentOwner} />
	<TextField label="Made" bind:value={made} />
	<label class="flex flex-col gap-1 text-sm">
		Photo
		<input
			type="file"
			accept={PHOTO_ACCEPT}
			class="file:mr-3 file:cursor-pointer file:rounded file:border file:border-primary file:bg-primary/10 file:px-4 file:py-2 file:font-medium file:text-primary hover:file:bg-primary/20"
			bind:this={photoInput}
		/>
	</label>
	<div class="flex gap-2">
		<Button type="submit" variant="fill" color="primary" {loading} disabled={loading}>
			{piece ? 'Save' : 'Create'}
		</Button>
		<Button type="button" disabled={loading} on:click={onDone}>Cancel</Button>
	</div>
	{#if errorMessage}
		<p class="text-error text-sm">{errorMessage}</p>
	{/if}
</form>
