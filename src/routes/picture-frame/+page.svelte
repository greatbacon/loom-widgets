<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from 'svelte-ux';
	import { invalidateAll } from '$app/navigation';
	import {
		DEFAULT_DEVICE_DIMENSIONS,
		type CropRect,
		type PictureFramePushResult
	} from '$lib/system/immich/pictureFrame';
	import type {
		Bloomin8DeviceInfo,
		Bloomin8PullSettings,
		Bloomin8PullSettingsInput
	} from '$lib/system/bloomin8/bloomin8Client.server';
	import CropEditor from './CropEditor.svelte';
	import ScheduleModal from './ScheduleModal.svelte';

	let { data } = $props();

	let device = $state<Bloomin8DeviceInfo | null>(null);
	let deviceError = $state<string | null>(null);
	let loading = $state(false);
	let processing = $state(false);
	let showCropEditor = $state(false);
	let showScheduleModal = $state(false);
	let scheduleSettings = $state<Bloomin8PullSettings | null>(null);
	let scheduleLoading = $state(false);
	let scheduleSaving = $state(false);
	let result = $state<PictureFramePushResult | null>(null);
	let errorMessage = $state<string | null>(null);
	let selectedAssetId = $state<string | null>(null);
	// Optimistic guess at which asset is now on the frame, set on a successful
	// push. Reset whenever fresh load data arrives, deferring back to the
	// server-derived `asset.active` (the DB's stored active flag, set when a
	// push to the frame succeeds).
	let pushedActiveId = $state<string | null>(null);

	$effect(() => {
		void data;
		pushedActiveId = null;
	});

	let selectedAsset = $derived(data.album?.assets.find((a) => a.id === selectedAssetId) ?? null);
	let hasProcessedAssets = $derived(data.album?.assets.some((a) => a.processed) ?? false);
	let hasUnprocessedAssets = $derived(data.album?.assets.some((a) => !a.processed) ?? false);
	let autoProcessing = $state(false);
	// Live device info when the frame is reachable, else the hardcoded defaults.
	let cropDevice = $derived(device ?? DEFAULT_DEVICE_DIMENSIONS);

	async function fetchDeviceInfo() {
		try {
			const response = await fetch('/picture-frame/device');
			if (!response.ok) {
				deviceError = (await response.text()) || `Request failed with status ${response.status}`;
				device = null;
				return;
			}
			device = await response.json();
			deviceError = null;
		} catch (err) {
			deviceError = err instanceof Error ? err.message : 'Failed to fetch device info';
			device = null;
		}
	}

	onMount(() => {
		fetchDeviceInfo();
	});

	async function pushPhoto(assetId?: string) {
		loading = true;
		errorMessage = null;
		result = null;

		try {
			const response = await fetch('/picture-frame', {
				method: 'POST',
				...(assetId
					? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assetId }) }
					: {})
			});

			if (!response.ok) {
				const body = await response.text();
				errorMessage = body || `Request failed with status ${response.status}`;
				return;
			}

			const pushResult: PictureFramePushResult = await response.json();
			result = pushResult;
			pushedActiveId = pushResult.asset.id;
			selectedAssetId = null;
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Failed to push photo';
		} finally {
			loading = false;
		}
	}

	function toggleSelect(assetId: string) {
		selectedAssetId = selectedAssetId === assetId ? null : assetId;
	}

	async function handleCropConfirm(crop: CropRect) {
		if (!selectedAssetId) return;
		processing = true;
		errorMessage = null;
		try {
			const response = await fetch('/picture-frame/process', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ assetId: selectedAssetId, crop })
			});
			if (!response.ok) {
				errorMessage = (await response.text()) || `Request failed with status ${response.status}`;
				return;
			}
			showCropEditor = false;
			await Promise.all([invalidateAll(), fetchDeviceInfo()]);
		} finally {
			processing = false;
		}
	}

	async function processNewPhotos() {
		autoProcessing = true;
		errorMessage = null;
		try {
			const response = await fetch('/picture-frame/process-all', { method: 'POST' });
			if (!response.ok) {
				errorMessage = (await response.text()) || `Request failed with status ${response.status}`;
				return;
			}
			await Promise.all([invalidateAll(), fetchDeviceInfo()]);
		} finally {
			autoProcessing = false;
		}
	}

	async function openScheduleModal() {
		scheduleLoading = true;
		errorMessage = null;
		try {
			const response = await fetch('/picture-frame/schedule');
			if (!response.ok) {
				errorMessage = (await response.text()) || `Request failed with status ${response.status}`;
				return;
			}
			scheduleSettings = await response.json();
			showScheduleModal = true;
		} finally {
			scheduleLoading = false;
		}
	}

	async function handleScheduleSave(input: Bloomin8PullSettingsInput) {
		scheduleSaving = true;
		errorMessage = null;
		try {
			const response = await fetch('/picture-frame/schedule', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(input)
			});
			if (!response.ok) {
				errorMessage = (await response.text()) || `Request failed with status ${response.status}`;
				return;
			}
			showScheduleModal = false;
		} finally {
			scheduleSaving = false;
		}
	}
</script>

<div class="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
	<h1 class="text-2xl font-bold">Picture Frame</h1>

	{#if device}
		<div class="flex flex-col items-center gap-1 text-sm">
			<p>{device.name} ({device.type})</p>
			<p>
				{device.width}x{device.height} &middot; Firmware {device.version} &middot; Battery
				{device.battery}%
			</p>
		</div>
	{:else if deviceError}
		<span
			class="inline-flex items-center gap-2 rounded-full border border-surface-content/20 px-3 py-1 text-sm"
			title={deviceError}
		>
			<span class="h-2.5 w-2.5 rounded-full bg-red-500"></span>
			Frame Unreachable
		</span>
	{/if}

	<div class="flex w-full flex-wrap justify-center gap-2">
		<Button
			variant="fill"
			color="primary"
			loading={scheduleLoading}
			disabled={!device}
			on:click={openScheduleModal}
		>
			Schedule pull…
		</Button>
		<Button
			variant="fill"
			color="primary"
			{loading}
			disabled={loading || !selectedAssetId || !selectedAsset?.processed}
			on:click={() => pushPhoto(selectedAssetId ?? undefined)}
		>
			Push selected photo
		</Button>
		<Button
			variant="fill"
			color="primary"
			{loading}
			disabled={loading || !hasProcessedAssets}
			on:click={() => pushPhoto()}
		>
			Push random photo
		</Button>
		<Button
			variant="outline"
			color="secondary"
			loading={processing}
			disabled={loading || processing || !selectedAssetId}
			on:click={() => (showCropEditor = true)}
		>
			Process
		</Button>
		<Button
			variant="outline"
			color="secondary"
			loading={autoProcessing}
			disabled={loading || processing || autoProcessing || !hasUnprocessedAssets}
			on:click={processNewPhotos}
		>
			Process new photos
		</Button>
	</div>

	{#if result}
		<p>Pushed "{result.asset.filename}" ({result.device.width}x{result.device.height})</p>
	{/if}

	{#if errorMessage}
		<p class="text-error">{errorMessage}</p>
	{/if}

	{#if data.album}
		<div class="grid w-full grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
			{#each data.album.assets as asset (asset.id)}
				<button
					type="button"
					onclick={() => toggleSelect(asset.id)}
					class="relative aspect-square overflow-hidden rounded {selectedAssetId === asset.id
						? 'ring-4 ring-primary'
						: ''}"
				>
					<img
						src={asset.thumbnailUrl}
						alt={asset.filename}
						loading="lazy"
						class="h-full w-full object-cover"
					/>
					{#if asset.processed}
						<span
							class="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs text-white"
							title="Processed"
						>
							✓
						</span>
					{/if}
					{#if pushedActiveId ? asset.id === pushedActiveId : asset.active}
						<span
							class="pointer-events-none absolute top-0 left-0 h-1/3 w-1/3 bg-success"
							style="clip-path: polygon(0 0, 100% 0, 0 100%);"
							title="Currently on frame"
						></span>
					{/if}
				</button>
			{/each}
		</div>
	{:else if data.albumError}
		<p class="text-error">{data.albumError}</p>
	{/if}

	{#if selectedAssetId}
		<CropEditor
			bind:open={showCropEditor}
			assetId={selectedAssetId}
			aspectRatio={cropDevice.width / cropDevice.height}
			onconfirm={handleCropConfirm}
			oncancel={() => (showCropEditor = false)}
		/>
	{/if}

	<ScheduleModal
		bind:open={showScheduleModal}
		settings={scheduleSettings}
		saving={scheduleSaving}
		onsave={handleScheduleSave}
		oncancel={() => (showScheduleModal = false)}
	/>
</div>
