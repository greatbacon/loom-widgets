import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';

type Texts = { loginMessage: string | null; ssoLabel: string | null };

function renderSignin(texts: Texts | null) {
	const brand = texts && {
		hubUrl: 'https://hub.example',
		name: 'Quiche Pizza',
		styleTag: '',
		...texts
	};
	return render(Page, { data: { isAuthenticated: false, brand, title: 'Sign in' } });
}

const button = (name: string) => page.getByRole('link', { name });
const logo = () => document.querySelector('img');

describe('/signin/+page.svelte', () => {
	it('shows only the default button text without a brand', async () => {
		const { container } = renderSignin(null);

		await expect.element(button('Sign in with SSO')).toBeInTheDocument();
		expect(logo()).toBeNull();
		expect(container.querySelector('p')).toBeNull();
	});

	it('shows the logo, login message and SSO label of the brand', async () => {
		renderSignin({ loginMessage: 'Hello there', ssoLabel: 'Quiche ID' });

		await expect.element(button('Sign in with Quiche ID')).toBeInTheDocument();
		await expect.element(page.getByText('Hello there')).toBeInTheDocument();
		expect(logo()?.getAttribute('src')).toBe('https://hub.example/branding/logo.png');
		expect(logo()?.getAttribute('alt')).toBe('Quiche Pizza');
	});

	it('falls back when the brand has no login message or SSO label', async () => {
		const { container } = renderSignin({ loginMessage: null, ssoLabel: null });

		await expect.element(button('Sign in with SSO')).toBeInTheDocument();
		expect(logo()).not.toBeNull();
		expect(container.querySelector('p')).toBeNull();
	});
});
