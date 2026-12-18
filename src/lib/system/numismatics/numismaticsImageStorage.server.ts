import { env } from '$env/dynamic/private';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const FORMATS = { jpeg: 'jpg', png: 'png', webp: 'webp' } as const;

export class NumismaticsImageStorage {
	constructor(private readonly directory: string = env.NUMISMATICS_DIR || 'data/numismatics') {}

	/** returns the new file name, or null when the bytes are not an accepted image */
	async save(data: Buffer): Promise<string | null> {
		// sharp only identifies the format here; the bytes are written unchanged
		const meta = await sharp(data)
			.metadata()
			.catch(() => null);
		const ext = FORMATS[meta?.format as keyof typeof FORMATS];
		if (!ext) return null;

		const file = `${randomUUID()}.${ext}`;
		const target = path.join(this.directory, file);
		await mkdir(this.directory, { recursive: true });
		try {
			await writeFile(`${target}.tmp`, data);
			await rename(`${target}.tmp`, target);
		} catch (error) {
			await rm(`${target}.tmp`, { force: true });
			throw error;
		}
		return file;
	}

	/** null when the file does not exist; other errors throw */
	async read(file: string): Promise<Buffer | null> {
		try {
			return await readFile(path.join(this.directory, file));
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
			throw error;
		}
	}

	async remove(file: string): Promise<void> {
		await rm(path.join(this.directory, file), { force: true });
	}
}
