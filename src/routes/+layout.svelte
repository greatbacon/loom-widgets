<script lang="ts">
	import './layout.css';
	import { AppBar, AppLayout, NavItem, settings } from 'svelte-ux';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { mdScreen } from '@layerstack/svelte-stores';
	import IconMdiImageFrame from '~icons/mdi/image-frame';
	import IconMdiYoutube from '~icons/mdi/youtube';
	import IconMdiCheckboxMarkedOutline from '~icons/mdi/checkbox-marked-outline';
	import IconMdiViewColumn from '~icons/mdi/view-column';

	let { data, children } = $props();

	const { showDrawer } = settings();

	$effect(() => {
		$showDrawer = $mdScreen;
	});
</script>

<svelte:head>
	<title>{page.data.title ? `${page.data.title} · Widgets` : 'Widgets'}</title>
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
		</svelte:fragment>

		<AppBar head={false} class="bg-primary text-primary-content">
			<div slot="title" class="ml-2 text-lg font-medium">
				<a href={resolve('/')}>Loom-Widgets</a>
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
