<script lang="ts">
	import './layout.css';
	import { AppBar, AppLayout, NavItem, settings } from 'svelte-ux';
	import { page } from '$app/state';
	import { asset, resolve } from '$app/paths';
	import { mdScreen } from '@layerstack/svelte-stores';
	import IconMdiImageFrame from '~icons/mdi/image-frame';
	import IconMdiYoutube from '~icons/mdi/youtube';
	import IconMdiCheckboxMarkedOutline from '~icons/mdi/checkbox-marked-outline';
	import IconMdiViewColumn from '~icons/mdi/view-column';
	import IconMdiDiamondStone from '~icons/mdi/diamond-stone';
	import IconMdiCurrencyUsd from '~icons/mdi/currency-usd';

	let { data, children } = $props();

	const appName = $derived(data.brand?.name ?? 'Widgets');
	const favicon = $derived(
		data.brand ? `${data.brand.hubUrl}/branding/favicon.ico` : asset('/favicon.png')
	);

	const { showDrawer } = settings();

	$effect(() => {
		$showDrawer = $mdScreen;
	});
</script>

<svelte:head>
	<title>{page.data.title ? `${page.data.title} · ${appName}` : appName}</title>
	<link rel="icon" href={favicon} />
	{#if data.brand}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- built from values validated by parseBrand -->
		{@html data.brand.styleTag}
	{/if}
</svelte:head>

{#if data.isAuthenticated}
	<AppLayout>
		<svelte:fragment slot="nav">
			<NavItem
				currentUrl={page.url}
				path="/picture-frame"
				text="Picture Frame"
				class="mt-2 justify-start pl-[2em] font-bold transition-shadow duration-200 hover:shadow-[0_0_10px_var(--color-primary)]"
				icon={IconMdiImageFrame}
			/>
			<NavItem
				currentUrl={page.url}
				path="/yt-dlp"
				text="YouTube DL"
				class="mt-2 justify-start pl-[2em] font-bold transition-shadow duration-200 hover:shadow-[0_0_10px_var(--color-primary)]"
				icon={IconMdiYoutube}
			/>
			<NavItem
				currentUrl={page.url}
				path="/todo"
				text="Todo"
				class="mt-2 justify-start pl-[2em] font-bold transition-shadow duration-200 hover:shadow-[0_0_10px_var(--color-primary)]"
				icon={IconMdiCheckboxMarkedOutline}
			/>
			<NavItem
				currentUrl={page.url}
				path="/kanban"
				text="Kanban"
				class="mt-2 justify-start pl-[2em] font-bold transition-shadow duration-200 hover:shadow-[0_0_10px_var(--color-primary)]"
				icon={IconMdiViewColumn}
			/>
			<NavItem
				currentUrl={page.url}
				path="/jewelry"
				text="Jewelry"
				class="mt-2 justify-start pl-[2em] font-bold transition-shadow duration-200 hover:shadow-[0_0_10px_var(--color-primary)]"
				icon={IconMdiDiamondStone}
			/>
			<NavItem
				currentUrl={page.url}
				path="/numismatics"
				text="Numismatics"
				class="mt-2 justify-start pl-[2em] font-bold transition-shadow duration-200 hover:shadow-[0_0_10px_var(--color-primary)]"
				icon={IconMdiCurrencyUsd}
			/>
		</svelte:fragment>

		<AppBar head={false} class="bg-primary text-primary-content">
			<div slot="title" class="ml-2 text-lg font-medium">
				<a href={resolve('/')} class="flex items-center gap-2">
					{#if data.brand}
						<img
							src="{data.brand.hubUrl}/branding/logo.png"
							alt={data.brand.name}
							class="h-8 w-auto"
						/>
					{/if}
					Loom-Widgets
				</a>
			</div>
			<div slot="actions">
				<a href="/auth/logout">Sign out</a>
			</div>
		</AppBar>

		<main>
			{@render children()}
		</main>
	</AppLayout>
{:else}
	<main>
		{@render children()}
	</main>
{/if}
