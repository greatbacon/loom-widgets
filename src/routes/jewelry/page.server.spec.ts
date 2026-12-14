import { describe, it, expect, vi, beforeEach } from 'vitest';

const listPieces = vi.hoisted(() => vi.fn());

vi.mock('$lib/system/jewelry/jewelryService.server', () => ({
	JewelryService: vi.fn().mockImplementation(function JewelryService() {
		return { listPieces };
	})
}));

const { load } = await import('./+page.server');

const run = (roles?: string[]) =>
	load({ locals: { roles } } as Parameters<typeof load>[0]) as Promise<Record<string, unknown>>;

describe('/jewelry load', () => {
	beforeEach(() => {
		listPieces.mockReset();
		listPieces.mockResolvedValue({ ok: true, data: [{ id: 'p' }], code: 200 });
	});

	it('returns the pieces', async () => {
		expect(await run(['founder'])).toEqual({ pieces: [{ id: 'p' }], canEdit: true, error: null });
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

	it('returns no pieces and the error when listing fails', async () => {
		listPieces.mockResolvedValue({ ok: false, error: 'Failed to list jewelry', code: 500 });

		expect(await run()).toMatchObject({ pieces: [], error: 'Failed to list jewelry' });
	});
});
