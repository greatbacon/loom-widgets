// Runs in the browser project, so the real cascade is checked against this app's layout.css,
// not just the generated text.
import { describe, it, expect, afterEach } from 'vitest';
import '../../../routes/layout.css';
import {
	renderThemeCss,
	deriveBrand,
	BRAND_SCHEMA_VERSION,
	DEFAULT_BRAND_TOKENS,
	type BrandTokens
} from '@getloom/branding';
import { renderBackgroundCss } from './brandStyle';

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

const brandTokens: BrandTokens = {
	...DEFAULT_BRAND_TOKENS,
	primary: '#0f766e',
	primaryDark: '#facc15',
	accent: '#f59e0b'
};

let style: HTMLStyleElement | undefined;

function apply(overrides: Partial<BrandTokens> = {}) {
	const tokens = { ...brandTokens, ...overrides };
	style = document.createElement('style');
	style.textContent = [
		renderThemeCss({
			schemaVersion: BRAND_SCHEMA_VERSION,
			updatedAt: '2026-12-13T00:00:00.000Z',
			tokens,
			derived: deriveBrand(tokens)
		}),
		renderBackgroundCss(tokens)
	].join('\n');
	// First in <head>, so it must win on specificity alone.
	document.head.prepend(style);
}

const root = () => getComputedStyle(document.documentElement);
const variable = (name: string) => root().getPropertyValue(name).trim();

afterEach(() => {
	style?.remove();
	document.documentElement.classList.remove('dark');
});

describe('brand CSS in the app cascade', () => {
	it('overrides the app theme in light mode', () => {
		apply();

		expect(variable('--color-primary')).toBe('#0f766e');
		expect(variable('--color-primary-content')).toBe('#ffffff');
		expect(variable('--color-secondary')).toBe('#f59e0b');
	});

	it('overrides the app theme in dark mode', () => {
		apply();
		document.documentElement.classList.add('dark');

		expect(variable('--color-primary')).toBe('#facc15');
		expect(variable('--color-primary-content')).toBe('#000000');
		expect(variable('--color-secondary')).toBe('#f59e0b');
	});

	it('applies bgLight to light mode only', () => {
		apply({ bgLight: '#fef3c7' });
		expect(root().backgroundColor).toBe('rgb(254, 243, 199)');

		document.documentElement.classList.add('dark');
		expect(root().backgroundColor).toBe(TRANSPARENT);
	});

	it('applies bgDark to dark mode only', () => {
		apply({ bgDark: '#1e1b4b' });
		expect(root().backgroundColor).toBe(TRANSPARENT);

		document.documentElement.classList.add('dark');
		expect(root().backgroundColor).toBe('rgb(30, 27, 75)');
	});

	it('renders no background CSS when both are unset', () => {
		expect(renderBackgroundCss(brandTokens)).toBe('');
	});
});
