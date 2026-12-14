import { page } from 'vitest/browser';
import { describe, expect, it, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import Layout from './+layout.svelte';

const children = createRawSnippet(() => ({ render: () => '<p>page content</p>' }));

const brand = {
	hubUrl: 'https://hub.example',
	name: 'Quiche Pizza',
	loginMessage: null,
	ssoLabel: null,
	styleTag: '<style data-testid="brand">html:root { --color-primary: #0f766e; }</style>'
};

function renderLayout(data: { isAuthenticated: boolean; brand: typeof brand | null }) {
	return render(Layout, { data, children });
}

const brandStyle = () => document.head.querySelector('style[data-testid="brand"]');
// The test runner's page has its own icon link, which is not ours.
const iconHref = () =>
	document.head.querySelector('link[rel="icon"]:not([href^="/__vitest__"])')?.getAttribute('href');
const headerLink = () => page.getByRole('link', { name: /Loom-Widgets/ });

afterEach(() => {
	document.title = '';
});

describe('/+layout.svelte', () => {
	it('injects no style without a brand', async () => {
		renderLayout({ isAuthenticated: true, brand: null });

		await expect.element(page.getByText('page content')).toBeInTheDocument();
		expect(brandStyle()).toBeNull();
	});

	it.each([true, false])(
		'injects the brand style when isAuthenticated is %s',
		async (isAuthenticated) => {
			renderLayout({ isAuthenticated, brand });

			await expect.element(page.getByText('page content')).toBeInTheDocument();
			await expect.poll(brandStyle).not.toBeNull();
		}
	);

	it('keeps the default title, favicon and header without a brand', async () => {
		renderLayout({ isAuthenticated: true, brand: null });

		await expect.element(headerLink()).toHaveTextContent('Loom-Widgets');
		await expect.poll(() => document.title).toBe('Widgets');
		expect(iconHref()).toMatch(/\/favicon\.png$/);
		expect(document.querySelector('img')).toBeNull();
	});

	it('takes the title, favicon and header logo from the brand', async () => {
		renderLayout({ isAuthenticated: true, brand });

		await expect.element(headerLink()).toHaveTextContent('Loom-Widgets');
		await expect.poll(() => document.title).toBe('Quiche Pizza');
		expect(iconHref()).toBe('https://hub.example/branding/favicon.ico');
		const logo = document.querySelector('img');
		expect(logo?.getAttribute('src')).toBe('https://hub.example/branding/logo.png');
		expect(logo?.getAttribute('alt')).toBe('Quiche Pizza');
	});
});
