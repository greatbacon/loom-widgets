import { parseBrand, type BrandDocument } from '@getloom/branding';

const TTL_MS = 30_000;
const TIMEOUT_MS = 2000;

let brand: BrandDocument | null = null;
let fetchedAt = -Infinity;
let pending: Promise<void> | null = null;

// Never rejects: on any failure the last good brand is kept.
async function refresh(hubUrl: string): Promise<void> {
	try {
		const res = await fetch(`${hubUrl}/branding/brand.json`, {
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const parsed = parseBrand(await res.json());
		if (!parsed) throw new Error('unsupported or invalid brand.json');
		brand = parsed;
	} catch (error) {
		console.warn('Could not read the brand from the hub:', error);
	}
}

/** Failures are cached too, so a hub that is down delays at most one load per 30 seconds. */
export async function getBrand(hubUrl: string): Promise<BrandDocument | null> {
	if (Date.now() - fetchedAt >= TTL_MS) {
		pending ??= refresh(hubUrl).finally(() => {
			fetchedAt = Date.now();
			pending = null;
		});
		await pending;
	}
	return brand;
}
