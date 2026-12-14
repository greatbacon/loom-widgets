import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';
import { BRAND_SCHEMA_VERSION, DEFAULT_BRAND_TOKENS, deriveBrand } from '@getloom/branding';

const hubUrl = 'https://hub.example';

const doc = {
	schemaVersion: BRAND_SCHEMA_VERSION,
	updatedAt: '2026-12-13T00:00:00.000Z',
	tokens: DEFAULT_BRAND_TOKENS,
	derived: deriveBrand(DEFAULT_BRAND_TOKENS)
};

const respond = (body: unknown, status = 200) =>
	Promise.resolve(new Response(JSON.stringify(body), { status }));

const failures: [string, () => Promise<Response>][] = [
	['a rejected fetch', () => Promise.reject(new TypeError('fetch failed'))],
	['a non-200 response', () => respond(doc, 500)],
	['bad JSON', () => Promise.resolve(new Response('<html>'))],
	['an unknown schemaVersion', () => respond({ ...doc, schemaVersion: 2 })]
];

let fetchMock: Mock<typeof fetch>;
let warn: Mock<typeof console.warn>;
let getBrand: typeof import('./brand.server').getBrand;

beforeEach(async () => {
	vi.useFakeTimers();
	fetchMock = vi.fn<typeof fetch>(() => respond(doc));
	vi.stubGlobal('fetch', fetchMock);
	warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	// The cache is module state.
	vi.resetModules();
	({ getBrand } = await import('./brand.server'));
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('getBrand', () => {
	it('requests brand.json with an abort signal and returns the parsed brand', async () => {
		expect(await getBrand(hubUrl)).toEqual(doc);
		expect(fetchMock).toHaveBeenCalledWith(`${hubUrl}/branding/brand.json`, {
			signal: expect.any(AbortSignal)
		});
		expect(warn).not.toHaveBeenCalled();
	});

	it('refetches only after 30 seconds', async () => {
		await getBrand(hubUrl);
		vi.advanceTimersByTime(29_999);
		await getBrand(hubUrl);
		expect(fetchMock).toHaveBeenCalledTimes(1);

		vi.advanceTimersByTime(1);
		await getBrand(hubUrl);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('shares one request between concurrent calls', async () => {
		const results = await Promise.all([getBrand(hubUrl), getBrand(hubUrl)]);

		expect(results).toEqual([doc, doc]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it.each(failures)('returns null on a first fetch with %s', async (_, failure) => {
		fetchMock.mockImplementation(failure);

		expect(await getBrand(hubUrl)).toBeNull();
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it.each(failures)('keeps the last good brand after %s', async (_, failure) => {
		await getBrand(hubUrl);
		fetchMock.mockImplementation(failure);
		vi.advanceTimersByTime(30_000);

		expect(await getBrand(hubUrl)).toEqual(doc);
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it('does not refetch within 30 seconds of a failure', async () => {
		fetchMock.mockImplementation(failures[0][1]);
		await getBrand(hubUrl);
		vi.advanceTimersByTime(29_999);

		expect(await getBrand(hubUrl)).toBeNull();
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});
