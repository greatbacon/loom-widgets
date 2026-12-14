import { renderThemeCss, type BrandDocument, type BrandTokens } from '@getloom/branding';

// Same selectors as renderThemeCss. An unset mode is transparent, so the browser's own
// canvas color shows and the other mode's background does not leak into it.
export function renderBackgroundCss({ bgLight, bgDark }: BrandTokens): string {
	if (!bgLight && !bgDark) return '';
	const light = `background-color: ${bgLight ?? 'transparent'};`;
	const dark = `background-color: ${bgDark ?? 'transparent'};`;
	return [
		`html:root { ${light} }`,
		`@media (prefers-color-scheme: dark) { html:root:not([data-theme]) { ${dark} } }`,
		`html:root.dark { ${dark} }`
	].join('\n');
}

// Only pass documents that came through parseBrand: the values are not escaped.
export function renderBrandStyleTag(doc: BrandDocument): string {
	return `<style>\n${renderThemeCss(doc)}\n${renderBackgroundCss(doc.tokens)}\n</style>`;
}
