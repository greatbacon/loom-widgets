<script lang="ts">
	import { Button } from 'svelte-ux';

	let { data } = $props();
</script>

<div class="flex min-h-screen items-center justify-center p-6">
	<div class="w-full max-w-md text-center">
		{#if data.brand}
			<img
				src="{data.brand.hubUrl}/branding/logo.png"
				alt={data.brand.name}
				class="mx-auto mb-4 h-20 w-auto"
			/>
		{/if}
		<h1 class="mb-6 text-2xl font-bold">Welcome</h1>
		{#if data.brand?.loginMessage}
			<p class="mb-6 whitespace-pre-line">{data.brand.loginMessage}</p>
		{/if}

		<div class="flex justify-center gap-2">
			<Button href="/auth/keycloak/login" variant="fill" color="primary">
				Sign in with {data.brand?.ssoLabel ?? 'SSO'}
			</Button>
		</div>
	</div>
</div>
