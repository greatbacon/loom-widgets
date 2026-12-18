import { describe, it, expect, vi, beforeEach } from 'vitest';

const listItems = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/numismatics/numismaticsService.server', () => ({
	NumismaticsService: vi.fn().mockImplementation(function NumismaticsService() {
		return { listItems };
	})
}));

const { load } = await import('./+page.server');

const run = (roles?: string[]) =>
	load({ locals: { roles } } as Parameters<typeof load>[0]) as Promise<Record<string, unknown>>;

describe('/numismatics load', () => {
	beforeEach(() => {
		listItems.mockReset();
		listItems.mockResolvedValue({ ok: true, data: [{ id: 'p' }], code: 200 });
	});

	it('returns the items', async () => {
		expect(await run(['founder'])).toEqual({ items: [{ id: 'p' }], canEdit: true, error: null });
	});

	it.each([
		[['founder'], true],
		[['leader'], true],
		[['member'], false],
		[[], false],
		[undefined, false]
	])('sets canEdit for roles %j to %s', async (roles, canEdit) => {
		expect(await run(roles)).toMatchObject({ canEdit });
	});

	it('returns no items and the error when listing fails', async () => {
		listItems.mockResolvedValue({ ok: false, error: 'Failed to list numismatics', code: 500 });

		expect(await run()).toMatchObject({ items: [], error: 'Failed to list numismatics' });
	});
});
