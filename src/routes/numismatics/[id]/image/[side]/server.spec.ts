import { describe, it, expect, vi, beforeEach } from 'vitest';

const setImage = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/numismatics/numismaticsService.server', () => ({
	NumismaticsService: vi.fn().mockImplementation(function NumismaticsService() {
		return { setImage };
	})
}));

const { PUT } = await import('./+server');

const URL = 'http://localhost/numismatics/c-1/image/obverse';

function event(request: Request, roles: string[] | undefined = ['founder'], side = 'obverse') {
	return {
		params: { id: 'c-1', side },
		request,
		locals: { keycloakSubject: 'sub-1', roles }
	} as unknown as Parameters<typeof PUT>[0];
}

function upload(field = 'image', value: string | Blob = new File(['abc'], 'coin.jpg')) {
	const form = new FormData();
	form.set(field, value);
	return new Request(URL, { method: 'PUT', body: form });
}

describe('PUT /numismatics/[id]/image/[side]', () => {
	beforeEach(() => {
		setImage.mockReset();
		setImage.mockResolvedValue({ ok: true, data: { id: 'c-1' }, code: 200 });
	});

	it.each([[['member']], [[]], [undefined]])('returns 403 for roles %j', async (roles) => {
		const request = upload();
		const denied = event(request);
		denied.locals.roles = roles;

		await expect(PUT(denied)).rejects.toMatchObject({ status: 403 });
		expect(request.bodyUsed).toBe(false);
		expect(setImage).not.toHaveBeenCalled();
	});

	it.each(['founder', 'leader'])(
		'passes id, side and file to the service for a %s',
		async (role) => {
			const response = await PUT(event(upload(), [role], 'reverse'));

			const [id, side, file] = setImage.mock.calls[0];
			expect(id).toBe('c-1');
			expect(side).toBe('reverse');
			expect(await file.text()).toBe('abc');
			expect(await response.json()).toEqual({ id: 'c-1' });
		}
	);

	it('returns 400 without an image file', async () => {
		for (const request of [upload('other'), upload('image', 'text')]) {
			await expect(PUT(event(request))).rejects.toMatchObject({
				status: 400,
				body: { message: 'image is required' }
			});
		}
		expect(setImage).not.toHaveBeenCalled();
	});

	it('returns 400 for a body that is not multipart', async () => {
		const request = new Request(URL, { method: 'PUT', body: '{}' });

		await expect(PUT(event(request))).rejects.toMatchObject({
			status: 400,
			body: { message: 'Invalid upload' }
		});
	});

	it('keeps the 413 when the body is over the size limit', async () => {
		const body = new ReadableStream({
			start(controller) {
				controller.error(Object.assign(new Error('Payload Too Large'), { status: 413 }));
			}
		});
		const request = new Request(URL, {
			method: 'PUT',
			headers: { 'Content-Type': 'multipart/form-data; boundary=x' },
			body,
			duplex: 'half'
		} as RequestInit);

		await expect(PUT(event(request))).rejects.toMatchObject({
			status: 413,
			body: { message: 'Image is too large' }
		});
	});

	it('propagates a service error such as a bad side', async () => {
		setImage.mockResolvedValue({ ok: false, error: 'side must be one of', code: 400 });

		await expect(PUT(event(upload(), ['founder'], 'front'))).rejects.toMatchObject({
			status: 400
		});
	});
});
