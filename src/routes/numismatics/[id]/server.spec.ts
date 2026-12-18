import { describe, it, expect, vi, beforeEach } from 'vitest';

const updateItem = vi.hoisted(() => vi.fn());
const deleteItem = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/numismatics/numismaticsService.server', () => ({
	NumismaticsService: vi.fn().mockImplementation(function NumismaticsService() {
		return { updateItem, deleteItem };
	})
}));

const { PATCH, DELETE } = await import('./+server');

function event(method: string, roles: string[] | undefined, body?: string) {
	return {
		params: { id: 'p-1' },
		request: new Request('http://localhost/numismatics/p-1', { method, body }),
		locals: { keycloakSubject: 'sub-1', roles }
	} as unknown as Parameters<typeof PATCH>[0] & Parameters<typeof DELETE>[0];
}

describe('/numismatics/[id]', () => {
	beforeEach(() => {
		updateItem.mockReset();
		deleteItem.mockReset();
		updateItem.mockResolvedValue({ ok: true, data: { id: 'p-1' }, code: 200 });
		deleteItem.mockResolvedValue({ ok: true, data: null, code: 204 });
	});

	it.each([[['member']], [[]], [undefined]])('returns 403 for roles %j', async (roles) => {
		const patch = event('PATCH', roles, '{"title":"x"}');

		await expect(PATCH(patch)).rejects.toMatchObject({ status: 403 });
		await expect(DELETE(event('DELETE', roles))).rejects.toMatchObject({ status: 403 });
		expect(patch.request.bodyUsed).toBe(false);
		expect(updateItem).not.toHaveBeenCalled();
		expect(deleteItem).not.toHaveBeenCalled();
	});

	it.each(['founder', 'leader'])('updates and deletes for a %s', async (role) => {
		const patched = await PATCH(event('PATCH', [role], '{"title":"x"}'));
		const deleted = await DELETE(event('DELETE', [role]));

		expect(updateItem).toHaveBeenCalledWith('p-1', { title: 'x' });
		expect(await patched.json()).toEqual({ id: 'p-1' });
		expect(deleteItem).toHaveBeenCalledWith('p-1');
		expect(deleted.status).toBe(204);
	});

	it('propagates service errors', async () => {
		updateItem.mockResolvedValue({ ok: false, error: 'Item not found', code: 404 });
		deleteItem.mockResolvedValue({ ok: false, error: 'Item not found', code: 404 });

		await expect(PATCH(event('PATCH', ['founder'], '{}'))).rejects.toMatchObject({ status: 404 });
		await expect(DELETE(event('DELETE', ['founder']))).rejects.toMatchObject({ status: 404 });
	});
});
