import { getSql } from '$lib/db/postgres.server';
import { JewelryRepo } from '$lib/system/jewelry/jewelryRepo';
import { JewelryPhotoStorage } from '$lib/system/jewelry/jewelryPhotoStorage.server';
import { parseId, parseText } from '$lib/system/util/validation';
import { parseOptionalText, parseType } from '$lib/system/jewelry/validation';
import { MAX_PHOTO_BYTES, type JewelryFields, type JewelryPiece } from './jewelry';

export interface Result<T> {
	ok: true;
	data: T;
	code: number;
}

export interface Error {
	ok: false;
	error: string;
	code: number;
}

export interface Photo {
	data: Buffer;
	contentType: string;
}

const log = console;

const OPTIONAL_FIELDS = ['description', 'orig_owner', 'current_owner', 'made'] as const;

const CONTENT_TYPES: Record<string, string> = {
	jpg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp'
};

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(error: string, code: number): Error {
	return { ok: false, error, code };
}

/** reads only the editable fields; anything else in the input is ignored */
function parseFields(input: Record<string, unknown>): Partial<JewelryFields> | Error {
	const fields: Partial<JewelryFields> = {};
	if (input.title !== undefined) {
		const validTitle = parseText(input.title, 'title');
		if (!validTitle.ok) return fail(validTitle.error, 400);
		fields.title = validTitle.value;
	}
	if (input.type !== undefined) {
		const validType = parseType(input.type);
		if (!validType.ok) return fail(validType.error, 400);
		fields.type = validType.value;
	}
	for (const name of OPTIONAL_FIELDS) {
		if (input[name] === undefined) continue;
		const valid = parseOptionalText(input[name], name);
		if (!valid.ok) return fail(valid.error, 400);
		fields[name] = valid.value;
	}
	return fields;
}

export class JewelryService {
	jewelryRepo: JewelryRepo;
	storage: JewelryPhotoStorage;

	constructor(jewelryRepo?: JewelryRepo, storage?: JewelryPhotoStorage) {
		this.jewelryRepo = jewelryRepo ?? new JewelryRepo(getSql());
		this.storage = storage ?? new JewelryPhotoStorage();
	}

	async listPieces(): Promise<Result<JewelryPiece[]> | Error> {
		try {
			const pieces = await this.jewelryRepo.findAll();
			return { ok: true, data: pieces, code: 200 };
		} catch (error) {
			log.error('Error listing jewelry:', error);
			return fail('Failed to list jewelry', 500);
		}
	}

	async createPiece(creatorSub: string, input: unknown): Promise<Result<JewelryPiece> | Error> {
		if (!creatorSub) return fail('creatorSub is required', 400);
		if (!isObject(input)) return fail('request body must be an object', 400);

		const validTitle = parseText(input.title, 'title');
		if (!validTitle.ok) return fail(validTitle.error, 400);
		const validType = parseType(input.type);
		if (!validType.ok) return fail(validType.error, 400);
		const fields = parseFields(input);
		if ('ok' in fields) return fields;
		const create = { ...fields, title: validTitle.value, type: validType.value };

		try {
			const piece = await this.jewelryRepo.create(creatorSub, create);
			return { ok: true, data: piece, code: 201 };
		} catch (error) {
			log.error('Error creating jewelry:', error);
			return fail('Failed to create piece', 500);
		}
	}

	async updatePiece(id: string, input: unknown): Promise<Result<JewelryPiece> | Error> {
		const validId = parseId(id, 'jewelryId');
		if (!validId.ok) return fail(validId.error, 400);
		if (!isObject(input)) return fail('request body must be an object', 400);

		const changes = parseFields(input);
		if ('ok' in changes) return changes;
		if (Object.keys(changes).length === 0) return fail('no changes provided', 400);

		try {
			const piece = await this.jewelryRepo.update(validId.value, changes);
			if (!piece) return fail('Piece not found', 404);
			return { ok: true, data: piece, code: 200 };
		} catch (error) {
			log.error('Error updating jewelry:', error);
			return fail('Failed to update piece', 500);
		}
	}

	async deletePiece(id: string): Promise<Result<null> | Error> {
		const validId = parseId(id, 'jewelryId');
		if (!validId.ok) return fail(validId.error, 400);

		try {
			const deleted = await this.jewelryRepo.delete(validId.value);
			if (!deleted) return fail('Piece not found', 404);
			if (deleted.thumbnail) await this.removeFile(deleted.thumbnail);
			return { ok: true, data: null, code: 204 };
		} catch (error) {
			log.error('Error deleting jewelry:', error);
			return fail('Failed to delete piece', 500);
		}
	}

	async setPhoto(id: string, file: File): Promise<Result<JewelryPiece> | Error> {
		const validId = parseId(id, 'jewelryId');
		if (!validId.ok) return fail(validId.error, 400);

		let saved: string | null = null;
		try {
			if (!(await this.jewelryRepo.findById(validId.value))) return fail('Piece not found', 404);
			if (file.size === 0) return fail('Photo is empty', 400);
			if (file.size > MAX_PHOTO_BYTES) return fail('Photo is too large', 413);

			saved = await this.storage.save(Buffer.from(await file.arrayBuffer()));
			if (!saved) return fail('Photo must be a JPEG, PNG or WebP image', 415);

			const updated = await this.jewelryRepo.setThumbnail(validId.value, saved);
			if (!updated) {
				await this.removeFile(saved);
				return fail('Piece not found', 404);
			}
			if (updated.previous) await this.removeFile(updated.previous);
			return { ok: true, data: updated.piece, code: 200 };
		} catch (error) {
			log.error('Error saving jewelry photo:', error);
			if (saved) await this.removeFile(saved);
			return fail('Failed to save photo', 500);
		}
	}

	async readPhoto(fileName: string): Promise<Result<Photo> | Error> {
		try {
			// only names stored on a row are read, which also blocks path traversal
			if (!(await this.jewelryRepo.findByThumbnail(fileName))) {
				return fail('Photo not found', 404);
			}
			const data = await this.storage.read(fileName);
			if (!data) return fail('Photo not found', 404);
			const contentType = CONTENT_TYPES[fileName.split('.').pop() ?? ''];
			return {
				ok: true,
				data: { data, contentType: contentType ?? 'application/octet-stream' },
				code: 200
			};
		} catch (error) {
			log.error('Error reading jewelry photo:', error);
			return fail('Failed to read photo', 500);
		}
	}

	/** a leftover file is not worth failing a request that already changed the database */
	private async removeFile(file: string): Promise<void> {
		try {
			await this.storage.remove(file);
		} catch (error) {
			log.error(`Error removing jewelry photo ${file}:`, error);
		}
	}
}
