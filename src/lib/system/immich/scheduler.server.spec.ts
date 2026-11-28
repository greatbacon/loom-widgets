import { describe, it, expect, vi, beforeEach } from 'vitest';

const processUnprocessedAssets = vi.hoisted(() => vi.fn());
const pictureFrameServiceConstructor = vi.hoisted(() => vi.fn());

vi.mock('./pictureFrameService.server', () => ({
	PictureFrameService: vi.fn().mockImplementation(function PictureFrameService(...args: unknown[]) {
		pictureFrameServiceConstructor(...args);
		return { processUnprocessedAssets };
	})
}));

const cronConstructor = vi.hoisted(() => vi.fn());

vi.mock('croner', () => ({
	Cron: vi.fn().mockImplementation(function Cron(...args: unknown[]) {
		cronConstructor(...args);
	}),
	scheduledJobs: [] as { name?: string; stop: () => void }[]
}));

const { runNightlyPictureFrameBatch, startNightlyPictureFrameScheduler } = await import(
	'./scheduler.server'
);

describe('runNightlyPictureFrameBatch', () => {
	beforeEach(() => {
		processUnprocessedAssets.mockReset();
		pictureFrameServiceConstructor.mockClear();
	});

	it('runs the batch through a default PictureFrameService', async () => {
		processUnprocessedAssets.mockResolvedValue({
			ok: true,
			data: { processedCount: 2, failedCount: 0 },
			code: 200
		});

		await runNightlyPictureFrameBatch();

		expect(pictureFrameServiceConstructor).toHaveBeenCalledWith();
		expect(processUnprocessedAssets).toHaveBeenCalledTimes(1);
	});

	it('logs the error when the batch returns a non-ok result', async () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
		processUnprocessedAssets.mockResolvedValue({
			ok: false,
			error: 'Failed to auto-process album assets',
			code: 502
		});

		await expect(runNightlyPictureFrameBatch()).resolves.toBeUndefined();

		expect(consoleError).toHaveBeenCalledWith(
			'Nightly picture-frame batch failed:',
			'Failed to auto-process album assets'
		);
		consoleError.mockRestore();
	});

	it('rejects when processUnprocessedAssets rejects', async () => {
		const error = new Error('unexpected');
		processUnprocessedAssets.mockRejectedValue(error);

		await expect(runNightlyPictureFrameBatch()).rejects.toBe(error);
	});
});

describe('startNightlyPictureFrameScheduler', () => {
	beforeEach(() => {
		cronConstructor.mockClear();
	});

	it('schedules the job for server-local midnight with overlap protection', () => {
		startNightlyPictureFrameScheduler();

		expect(cronConstructor).toHaveBeenCalledWith(
			'0 0 * * *',
			expect.objectContaining({ protect: true }),
			expect.any(Function)
		);
	});
});
