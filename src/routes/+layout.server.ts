import { env } from '$env/dynamic/private';
import { getBrand } from '$lib/system/branding/brand.server';
import { renderBrandStyleTag } from '$lib/system/branding/brandStyle';
import type { LayoutServerLoad } from './$types';

async function loadBrand() {
	// Read at runtime: the image is built without a domain.
	const hubUrl = env.HUB_URL?.replace(/\/+$/, '');
	if (!hubUrl) return null;
	const doc = await getBrand(hubUrl);
	if (!doc) return null;
	const { name, loginMessage, ssoLabel } = doc.tokens;
	return { hubUrl, name, loginMessage, ssoLabel, styleTag: renderBrandStyleTag(doc) };
}

export const load: LayoutServerLoad = async ({ locals }) => {
	return {
		isAuthenticated: !!locals.keycloakSubject,
		brand: await loadBrand()
	};
};
