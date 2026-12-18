import { describe, it, expect, vi, beforeEach } from 'vitest';

const createItem = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/numismatics/numismaticsService.server', () => ({
	NumismaticsService: vi.fn().mockImplementation(function NumismaticsService() {
		return { createItem };
	})
}));

const { POST } = await import('./+server');

function event(roles: string[] | undefined, body = '{"title":"Dime"}', sub = 'sub-1') {
	return {
		request: new Request('http://localhost/numismatics', { method: 'POST', body }),
		locals: { keycloakSubject: sub || undefined, roles }
	} as unknown as Parameters<typeof POST>[0];
}

describe('POST /numismatics', () => {
	beforeEach(() => {
		createItem.mockReset();
		createItem.mockResolvedValue({ ok: true, data: { id: 'p' }, code: 201 });
	});

	it.each([[['member']], [[]], [undefined]])('returns 403 for roles %j', async (roles) => {
		const denied = event(roles);

		await expect(POST(denied)).rejects.toMatchObject({ status: 403 });
		expect(denied.request.bodyUsed).toBe(false);
		expect(createItem).not.toHaveBeenCalled();
	});

	it.each(['founder', 'leader'])('creates for a %s', async (role) => {
		const response = await POST(event([role]));

		expect(createItem).toHaveBeenCalledWith('sub-1', { title: 'Dime' });
		expect(response.status).toBe(201);
		expect(await response.json()).toEqual({ id: 'p' });
	});

	it('returns 401 without a keycloakSubject', async () => {
		await expect(POST(event(['founder'], '{}', ''))).rejects.toMatchObject({ status: 401 });
		expect(createItem).not.toHaveBeenCalled();
	});

	it('returns 400 on malformed JSON', async () => {
		await expect(POST(event(['founder'], '{bad'))).rejects.toMatchObject({ status: 400 });
	});

	it('propagates a service error', async () => {
		createItem.mockResolvedValue({ ok: false, error: 'bad type', code: 400 });

		await expect(POST(event(['founder']))).rejects.toMatchObject({
			status: 400,
			body: { message: 'bad type' }
		});
	});
});
