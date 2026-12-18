import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { NumismaticsImageStorage } from './numismaticsImageStorage.server';

const image = (format: 'jpeg' | 'png' | 'webp' | 'gif') =>
	sharp({ create: { width: 2, height: 2, channels: 3, background: '#c00' } })
		.toFormat(format)
		.toBuffer();

describe('NumismaticsImageStorage', () => {
	let root: string;
	let directory: string;
	let storage: NumismaticsImageStorage;

	beforeEach(async () => {
		root = await mkdtemp(path.join(tmpdir(), 'numismatics-'));
		// not created yet: save must create it
		directory = path.join(root, 'numismatics');
		storage = new NumismaticsImageStorage(directory);
	});

	afterEach(async () => {
		await rm(root, { recursive: true, force: true });
	});

	it.each([
		['jpeg', 'jpg'],
		['png', 'png'],
		['webp', 'webp']
	] as const)('saves %s byte for byte as .%s', async (format, ext) => {
		const data = await image(format);
		const file = await storage.save(data);

		expect(file).toMatch(new RegExp(`^[0-9a-f-]{36}\\.${ext}$`));
		expect(await readdir(directory)).toEqual([file]);
		expect((await readFile(path.join(directory, file!))).equals(data)).toBe(true);
		expect((await storage.read(file!))?.equals(data)).toBe(true);
	});

	it('rejects non-images and unsupported formats without writing anything', async () => {
		expect(await storage.save(Buffer.from('not an image'))).toBeNull();
		expect(await storage.save(await image('gif'))).toBeNull();
		await expect(readdir(root)).resolves.toEqual([]);
	});

	it('returns null when reading a missing file', async () => {
		expect(await storage.read('missing.jpg')).toBeNull();
	});

	it('throws on read errors other than a missing file', async () => {
		await expect(new NumismaticsImageStorage(root).read('.')).rejects.toThrow();
	});

	it('removes a file and ignores a missing one', async () => {
		const file = await storage.save(await image('png'));
		await storage.remove(file!);
		expect(await readdir(directory)).toEqual([]);
		await expect(storage.remove(file!)).resolves.toBeUndefined();
	});
});
