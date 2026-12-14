import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
	BRAND_SCHEMA_VERSION,
	DEFAULT_BRAND_TOKENS,
	deriveBrand,
	type BrandTokens
} from '@getloom/branding';

const mockEnv = vi.hoisted(() => ({ HUB_URL: undefined as string | undefined }));
const getBrand = vi.hoisted(() => vi.fn());

vi.mock('$env/dynamic/private', () => ({ env: mockEnv }));
vi.mock('$lib/system/branding/brand.server', () => ({ getBrand }));

const { load } = await import('./+layout.server');

const tokens: BrandTokens = {
	...DEFAULT_BRAND_TOKENS,
	name: 'Quiche Pizza',
	primary: '#0f766e',
	loginMessage: 'Hello',
	ssoLabel: 'Quiche ID'
};

const doc = {
	schemaVersion: BRAND_SCHEMA_VERSION,
	updatedAt: '2026-12-13T00:00:00.000Z',
	tokens,
	derived: deriveBrand(tokens)
};

async function run(locals: Partial<App.Locals> = {}) {
	const event = { locals } as Parameters<typeof load>[0];
	return (await load(event)) as Exclude<Awaited<ReturnType<typeof load>>, void>;
}

beforeEach(() => {
	mockEnv.HUB_URL = 'https://hub.example';
	getBrand.mockReset().mockResolvedValue(doc);
});

describe('root layout load', () => {
	it.each([undefined, ''])('has no brand when HUB_URL is %j', async (hubUrl) => {
		mockEnv.HUB_URL = hubUrl;

		expect((await run()).brand).toBeNull();
		expect(getBrand).not.toHaveBeenCalled();
	});

	it('has no brand when none could be read', async () => {
		getBrand.mockResolvedValue(null);

		expect((await run()).brand).toBeNull();
	});

	it('returns the brand with trailing slashes trimmed from the hub URL', async () => {
		mockEnv.HUB_URL = 'https://hub.example//';

		const { brand } = await run();

		expect(getBrand).toHaveBeenCalledWith('https://hub.example');
		expect(brand).toEqual({
			hubUrl: 'https://hub.example',
			name: 'Quiche Pizza',
			loginMessage: 'Hello',
			ssoLabel: 'Quiche ID',
			styleTag: expect.stringContaining('--color-primary: #0f766e;')
		});
	});

	it('is authenticated only with a Keycloak subject', async () => {
		expect((await run()).isAuthenticated).toBe(false);
		expect((await run({ keycloakSubject: 'abc' })).isAuthenticated).toBe(true);
	});
});
