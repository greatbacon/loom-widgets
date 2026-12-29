import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockEnv = vi.hoisted(() => ({
	IMMICH_URL: 'http://immich.test',
	IMMICH_API_KEY: 'test-key'
}));

vi.mock('$env/dynamic/private', () => ({ env: mockEnv }));

const { ImmichClient } = await import('./immichClient.server');

describe('ImmichClient', () => {
	beforeEach(() => {
		mockEnv.IMMICH_URL = 'http://immich.test';
		mockEnv.IMMICH_API_KEY = 'test-key';
		vi.unstubAllGlobals();
	});

	describe('getAlbum', () => {
		const albumResponse = () =>
			new Response(JSON.stringify({ id: 'album-1', albumName: 'Trip' }), { status: 200 });

		const searchResponse = (items: unknown[], nextCursor: string | null = null) =>
			new Response(JSON.stringify({ assets: { items, nextCursor } }), { status: 200 });

		const asset = (id: string) => ({
			id,
			originalFileName: `${id}.jpg`,
			fileCreatedAt: '2026-01-01T00:00:00.000Z',
			type: 'IMAGE'
		});

		const searchRequest = (cursor?: string) => ({
			method: 'POST',
			headers: {
				'x-api-key': 'test-key',
				Accept: 'application/json',
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				filter: {
					albumIds: { any: ['album-1'] },
					trashedAt: { eq: null },
					visibility: { in: ['timeline', 'archive'] }
				},
				size: 1000,
				cursor
			})
		});

		it('requests the album, then searches for its assets', async () => {
			const fetchStub = vi
				.fn()
				.mockResolvedValueOnce(albumResponse())
				.mockResolvedValueOnce(searchResponse([]));
			vi.stubGlobal('fetch', fetchStub);

			const client = new ImmichClient();
			await client.getAlbum('album-1');

			expect(fetchStub).toHaveBeenCalledTimes(2);
			expect(fetchStub).toHaveBeenNthCalledWith(1, 'http://immich.test/api/albums/album-1', {
				headers: { 'x-api-key': 'test-key', Accept: 'application/json' }
			});
			expect(fetchStub).toHaveBeenNthCalledWith(
				2,
				'http://immich.test/api/search/metadata',
				searchRequest()
			);
		});

		it('returns the album with the assets found by search', async () => {
			vi.stubGlobal(
				'fetch',
				vi
					.fn()
					.mockResolvedValueOnce(albumResponse())
					.mockResolvedValueOnce(searchResponse([asset('a')]))
			);

			const client = new ImmichClient();
			const result = await client.getAlbum('album-1');

			expect(result).toEqual({ id: 'album-1', albumName: 'Trip', assets: [asset('a')] });
		});

		it('follows nextCursor and concatenates the pages in order', async () => {
			const fetchStub = vi
				.fn()
				.mockResolvedValueOnce(albumResponse())
				.mockResolvedValueOnce(searchResponse([asset('b')], 'page-2'))
				.mockResolvedValueOnce(searchResponse([asset('a')]));
			vi.stubGlobal('fetch', fetchStub);

			const client = new ImmichClient();
			const result = await client.getAlbum('album-1');

			expect(fetchStub).toHaveBeenCalledTimes(3);
			expect(fetchStub).toHaveBeenNthCalledWith(
				3,
				'http://immich.test/api/search/metadata',
				searchRequest('page-2')
			);
			expect(result.assets).toEqual([asset('b'), asset('a')]);
		});

		it('returns no assets for an empty album', async () => {
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValueOnce(albumResponse()).mockResolvedValueOnce(searchResponse([]))
			);

			const client = new ImmichClient();
			const result = await client.getAlbum('album-1');

			expect(result.assets).toEqual([]);
		});

		it('throws without searching when the album response is non-ok', async () => {
			const fetchStub = vi
				.fn()
				.mockResolvedValueOnce(new Response(null, { status: 404, statusText: 'Not Found' }));
			vi.stubGlobal('fetch', fetchStub);

			const client = new ImmichClient();

			await expect(client.getAlbum('missing-album')).rejects.toThrow(
				'Immich request failed: 404 Not Found'
			);
			expect(fetchStub).toHaveBeenCalledTimes(1);
		});

		it('throws when the search response is non-ok', async () => {
			vi.stubGlobal(
				'fetch',
				vi
					.fn()
					.mockResolvedValueOnce(albumResponse())
					.mockResolvedValueOnce(new Response(null, { status: 403, statusText: 'Forbidden' }))
			);

			const client = new ImmichClient();

			await expect(client.getAlbum('album-1')).rejects.toThrow(
				'Immich request failed: 403 Forbidden'
			);
		});

		it('throws rather than returning a partial album when a later page fails', async () => {
			vi.stubGlobal(
				'fetch',
				vi
					.fn()
					.mockResolvedValueOnce(albumResponse())
					.mockResolvedValueOnce(searchResponse([asset('a')], 'page-2'))
					.mockResolvedValueOnce(
						new Response(null, { status: 500, statusText: 'Internal Server Error' })
					)
			);

			const client = new ImmichClient();

			await expect(client.getAlbum('album-1')).rejects.toThrow(
				'Immich request failed: 500 Internal Server Error'
			);
		});

		it('propagates a network failure when fetch rejects', async () => {
			vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

			const client = new ImmichClient();

			await expect(client.getAlbum('album-1')).rejects.toThrow('network down');
		});
	});

	describe('getAssetOriginal', () => {
		it('builds the request with the correct URL and x-api-key header', async () => {
			const fetchStub = vi
				.fn()
				.mockResolvedValue(new Response(new Blob([new Uint8Array([1, 2, 3])]), { status: 200 }));
			vi.stubGlobal('fetch', fetchStub);

			const client = new ImmichClient();
			await client.getAssetOriginal('asset-1');

			expect(fetchStub).toHaveBeenCalledWith('http://immich.test/api/assets/asset-1/original', {
				headers: { 'x-api-key': 'test-key' }
			});
		});

		it('returns the raw bytes and content type on a 200 response', async () => {
			const bytes = new Uint8Array([1, 2, 3, 4]);
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(
					new Response(new Blob([bytes]), {
						status: 200,
						headers: { 'content-type': 'image/webp' }
					})
				)
			);

			const client = new ImmichClient();
			const result = await client.getAssetOriginal('asset-1');

			expect(new Uint8Array(result.data)).toEqual(bytes);
			expect(result.contentType).toBe('image/webp');
		});

		it('defaults content type to image/jpeg when the header is missing', async () => {
			const bytes = new Uint8Array([1, 2, 3, 4]);
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(new Response(new Blob([bytes]), { status: 200 }))
			);

			const client = new ImmichClient();
			const result = await client.getAssetOriginal('asset-1');

			expect(result.contentType).toBe('image/jpeg');
		});

		it('throws a descriptive error when the response is non-ok', async () => {
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(new Response(null, { status: 404, statusText: 'Not Found' }))
			);

			const client = new ImmichClient();

			await expect(client.getAssetOriginal('missing-asset')).rejects.toThrow(
				'Immich request failed: 404 Not Found'
			);
		});

		it('propagates a network failure when fetch rejects', async () => {
			vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

			const client = new ImmichClient();

			await expect(client.getAssetOriginal('asset-1')).rejects.toThrow('network down');
		});
	});

	describe('getAssetThumbnail', () => {
		it('builds the request with the correct URL and x-api-key header', async () => {
			const fetchStub = vi.fn().mockResolvedValue(
				new Response(new Blob([new Uint8Array([1, 2, 3])]), {
					status: 200,
					headers: { 'content-type': 'image/webp' }
				})
			);
			vi.stubGlobal('fetch', fetchStub);

			const client = new ImmichClient();
			await client.getAssetThumbnail('asset-1');

			expect(fetchStub).toHaveBeenCalledWith('http://immich.test/api/assets/asset-1/thumbnail', {
				headers: { 'x-api-key': 'test-key' }
			});
		});

		it('returns the raw bytes and content type on a 200 response', async () => {
			const bytes = new Uint8Array([1, 2, 3, 4]);
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(
					new Response(new Blob([bytes]), {
						status: 200,
						headers: { 'content-type': 'image/webp' }
					})
				)
			);

			const client = new ImmichClient();
			const result = await client.getAssetThumbnail('asset-1');

			expect(new Uint8Array(result.data)).toEqual(bytes);
			expect(result.contentType).toBe('image/webp');
		});

		it('defaults content type to image/jpeg when the header is missing', async () => {
			const bytes = new Uint8Array([1, 2, 3, 4]);
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(new Response(new Blob([bytes]), { status: 200 }))
			);

			const client = new ImmichClient();
			const result = await client.getAssetThumbnail('asset-1');

			expect(result.contentType).toBe('image/jpeg');
		});

		it('throws a descriptive error when the response is non-ok', async () => {
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(new Response(null, { status: 404, statusText: 'Not Found' }))
			);

			const client = new ImmichClient();

			await expect(client.getAssetThumbnail('missing-asset')).rejects.toThrow(
				'Immich request failed: 404 Not Found'
			);
		});

		it('propagates a network failure when fetch rejects', async () => {
			vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

			const client = new ImmichClient();

			await expect(client.getAssetThumbnail('asset-1')).rejects.toThrow('network down');
		});
	});

	describe('getAssetPreview', () => {
		it('builds the request with the correct URL, size=preview query param, and x-api-key header', async () => {
			const fetchStub = vi.fn().mockResolvedValue(
				new Response(new Blob([new Uint8Array([1, 2, 3])]), {
					status: 200,
					headers: { 'content-type': 'image/jpeg' }
				})
			);
			vi.stubGlobal('fetch', fetchStub);

			const client = new ImmichClient();
			await client.getAssetPreview('asset-1');

			expect(fetchStub).toHaveBeenCalledWith(
				'http://immich.test/api/assets/asset-1/thumbnail?size=preview',
				{ headers: { 'x-api-key': 'test-key' } }
			);
		});

		it('returns the raw bytes and content type on a 200 response', async () => {
			const bytes = new Uint8Array([1, 2, 3, 4]);
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(
					new Response(new Blob([bytes]), {
						status: 200,
						headers: { 'content-type': 'image/jpeg' }
					})
				)
			);

			const client = new ImmichClient();
			const result = await client.getAssetPreview('asset-1');

			expect(new Uint8Array(result.data)).toEqual(bytes);
			expect(result.contentType).toBe('image/jpeg');
		});

		it('defaults content type to image/jpeg when the header is missing', async () => {
			const bytes = new Uint8Array([1, 2, 3, 4]);
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(new Response(new Blob([bytes]), { status: 200 }))
			);

			const client = new ImmichClient();
			const result = await client.getAssetPreview('asset-1');

			expect(result.contentType).toBe('image/jpeg');
		});

		it('throws a descriptive error when the response is non-ok', async () => {
			vi.stubGlobal(
				'fetch',
				vi.fn().mockResolvedValue(new Response(null, { status: 404, statusText: 'Not Found' }))
			);

			const client = new ImmichClient();

			await expect(client.getAssetPreview('missing-asset')).rejects.toThrow(
				'Immich request failed: 404 Not Found'
			);
		});

		it('propagates a network failure when fetch rejects', async () => {
			vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

			const client = new ImmichClient();

			await expect(client.getAssetPreview('asset-1')).rejects.toThrow('network down');
		});
	});
});
