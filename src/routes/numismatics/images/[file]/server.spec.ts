import { describe, it, expect, vi, beforeEach } from 'vitest';

const readImage = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/numismatics/numismaticsService.server', () => ({
	NumismaticsService: vi.fn().mockImplementation(function NumismaticsService() {
		return { readImage };
	})
}));

const { GET } = await import('./+server');

const run = () => GET({ params: { file: 'abc.png' } } as Parameters<typeof GET>[0]);

describe('GET /numismatics/images/[file]', () => {
	beforeEach(() => {
		readImage.mockReset();
	});

	it('returns the bytes with the content type and an immutable private cache', async () => {
		const data = Buffer.from([1, 2, 3, 4]);
		readImage.mockResolvedValue({
			ok: true,
			data: { data, contentType: 'image/png' },
			code: 200
		});

		const response = await run();

		expect(readImage).toHaveBeenCalledWith('abc.png');
		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('image/png');
		expect(response.headers.get('Cache-Control')).toBe('private, max-age=31536000, immutable');
		expect(Buffer.from(await response.arrayBuffer())).toEqual(data);
	});

	it('throws a 404 when there is no such image', async () => {
		readImage.mockResolvedValue({ ok: false, error: 'Image not found', code: 404 });

		await expect(run()).rejects.toMatchObject({
			status: 404,
			body: { message: 'Image not found' }
		});
	});
});
