import { describe, it, expect, vi, beforeEach } from 'vitest';

const readPhoto = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/jewelry/jewelryService.server', () => ({
	JewelryService: vi.fn().mockImplementation(function JewelryService() {
		return { readPhoto };
	})
}));

const { GET } = await import('./+server');

const run = () => GET({ params: { file: 'abc.png' } } as Parameters<typeof GET>[0]);

describe('GET /jewelry/photos/[file]', () => {
	beforeEach(() => {
		readPhoto.mockReset();
	});

	it('returns the bytes with the content type and an immutable private cache', async () => {
		const data = Buffer.from([1, 2, 3, 4]);
		readPhoto.mockResolvedValue({
			ok: true,
			data: { data, contentType: 'image/png' },
			code: 200
		});

		const response = await run();

		expect(readPhoto).toHaveBeenCalledWith('abc.png');
		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('image/png');
		expect(response.headers.get('Cache-Control')).toBe('private, max-age=31536000, immutable');
		expect(Buffer.from(await response.arrayBuffer())).toEqual(data);
	});

	it('throws a 404 when there is no such photo', async () => {
		readPhoto.mockResolvedValue({ ok: false, error: 'Photo not found', code: 404 });

		await expect(run()).rejects.toMatchObject({
			status: 404,
			body: { message: 'Photo not found' }
		});
	});
});
