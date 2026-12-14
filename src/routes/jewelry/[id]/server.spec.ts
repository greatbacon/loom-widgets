import { describe, it, expect, vi, beforeEach } from 'vitest';

const updatePiece = vi.hoisted(() => vi.fn());
const deletePiece = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/jewelry/jewelryService.server', () => ({
	JewelryService: vi.fn().mockImplementation(function JewelryService() {
		return { updatePiece, deletePiece };
	})
}));

const { PATCH, DELETE } = await import('./+server');

function event(method: string, roles: string[] | undefined, body?: string) {
	return {
		params: { id: 'p-1' },
		request: new Request('http://localhost/jewelry/p-1', { method, body }),
		locals: { keycloakSubject: 'sub-1', roles }
	} as unknown as Parameters<typeof PATCH>[0] & Parameters<typeof DELETE>[0];
}

describe('/jewelry/[id]', () => {
	beforeEach(() => {
		updatePiece.mockReset();
		deletePiece.mockReset();
		updatePiece.mockResolvedValue({ ok: true, data: { id: 'p-1' }, code: 200 });
		deletePiece.mockResolvedValue({ ok: true, data: null, code: 204 });
	});

	it.each([[['member']], [[]], [undefined]])('returns 403 for roles %j', async (roles) => {
		const patch = event('PATCH', roles, '{"title":"x"}');

		await expect(PATCH(patch)).rejects.toMatchObject({ status: 403 });
		await expect(DELETE(event('DELETE', roles))).rejects.toMatchObject({ status: 403 });
		expect(patch.request.bodyUsed).toBe(false);
		expect(updatePiece).not.toHaveBeenCalled();
		expect(deletePiece).not.toHaveBeenCalled();
	});

	it.each(['founder', 'leader'])('updates and deletes for a %s', async (role) => {
		const patched = await PATCH(event('PATCH', [role], '{"title":"x"}'));
		const deleted = await DELETE(event('DELETE', [role]));

		expect(updatePiece).toHaveBeenCalledWith('p-1', { title: 'x' });
		expect(await patched.json()).toEqual({ id: 'p-1' });
		expect(deletePiece).toHaveBeenCalledWith('p-1');
		expect(deleted.status).toBe(204);
	});

	it('propagates service errors', async () => {
		updatePiece.mockResolvedValue({ ok: false, error: 'Piece not found', code: 404 });
		deletePiece.mockResolvedValue({ ok: false, error: 'Piece not found', code: 404 });

		await expect(PATCH(event('PATCH', ['founder'], '{}'))).rejects.toMatchObject({ status: 404 });
		await expect(DELETE(event('DELETE', ['founder']))).rejects.toMatchObject({ status: 404 });
	});
});
