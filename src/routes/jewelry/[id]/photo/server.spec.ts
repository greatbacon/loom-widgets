import { describe, it, expect, vi, beforeEach } from 'vitest';

const setPhoto = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/jewelry/jewelryService.server', () => ({
	JewelryService: vi.fn().mockImplementation(function JewelryService() {
		return { setPhoto };
	})
}));

const { PUT } = await import('./+server');

const URL = 'http://localhost/jewelry/p-1/photo';

function event(request: Request, roles: string[] | undefined = ['founder']) {
	return {
		params: { id: 'p-1' },
		request,
		locals: { keycloakSubject: 'sub-1', roles }
	} as unknown as Parameters<typeof PUT>[0];
}

function upload(field = 'photo', value: string | Blob = new File(['abc'], 'ring.jpg')) {
	const form = new FormData();
	form.set(field, value);
	return new Request(URL, { method: 'PUT', body: form });
}

describe('PUT /jewelry/[id]/photo', () => {
	beforeEach(() => {
		setPhoto.mockReset();
		setPhoto.mockResolvedValue({ ok: true, data: { id: 'p-1' }, code: 200 });
	});

	it.each([[['member']], [[]], [undefined]])('returns 403 for roles %j', async (roles) => {
		const request = upload();
		const denied = event(request);
		denied.locals.roles = roles;

		await expect(PUT(denied)).rejects.toMatchObject({ status: 403 });
		expect(request.bodyUsed).toBe(false);
		expect(setPhoto).not.toHaveBeenCalled();
	});

	it.each(['founder', 'leader'])('passes the file to the service for a %s', async (role) => {
		const response = await PUT(event(upload(), [role]));

		const [id, file] = setPhoto.mock.calls[0];
		expect(id).toBe('p-1');
		expect(await file.text()).toBe('abc');
		expect(await response.json()).toEqual({ id: 'p-1' });
	});

	it('returns 400 without a photo file', async () => {
		for (const request of [upload('other'), upload('photo', 'text')]) {
			await expect(PUT(event(request))).rejects.toMatchObject({
				status: 400,
				body: { message: 'photo is required' }
			});
		}
		expect(setPhoto).not.toHaveBeenCalled();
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
			body: { message: 'Photo is too large' }
		});
	});

	it('propagates a service error', async () => {
		setPhoto.mockResolvedValue({ ok: false, error: 'Piece not found', code: 404 });

		await expect(PUT(event(upload()))).rejects.toMatchObject({ status: 404 });
	});
});
