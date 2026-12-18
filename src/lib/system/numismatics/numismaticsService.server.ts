import { getSql } from '$lib/db/postgres.server';
import { NumismaticsRepo } from '$lib/system/numismatics/numismaticsRepo';
import { NumismaticsImageStorage } from '$lib/system/numismatics/numismaticsImageStorage.server';
import { parseId, parseText } from '$lib/system/util/validation';
import {
	parseCode,
	parseLink,
	parseOptionalText,
	parseRegion,
	parseType
} from '$lib/system/numismatics/validation';
import {
	IMAGE_SIDES,
	MAX_IMAGE_BYTES,
	type ImageSide,
	type NumismaticFields,
	type NumismaticItem
} from './numismatic';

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

export interface Image {
	data: Buffer;
	contentType: string;
}

const log = console;

const OPTIONAL_FIELDS = ['value', 'issued', 'description'] as const;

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
function parseFields(input: Record<string, unknown>): Partial<NumismaticFields> | Error {
	const fields: Partial<NumismaticFields> = {};
	if (input.title !== undefined) {
		const valid = parseText(input.title, 'title');
		if (!valid.ok) return fail(valid.error, 400);
		fields.title = valid.value;
	}
	if (input.type !== undefined) {
		const valid = parseType(input.type);
		if (!valid.ok) return fail(valid.error, 400);
		fields.type = valid.value;
	}
	if (input.region !== undefined) {
		const valid = parseRegion(input.region);
		if (!valid.ok) return fail(valid.error, 400);
		fields.region = valid.value;
	}
	if (input.code !== undefined) {
		const valid = parseCode(input.code);
		if (!valid.ok) return fail(valid.error, 400);
		fields.code = valid.value;
	}
	if (input.link !== undefined) {
		const valid = parseLink(input.link);
		if (!valid.ok) return fail(valid.error, 400);
		fields.link = valid.value;
	}
	for (const name of OPTIONAL_FIELDS) {
		if (input[name] === undefined) continue;
		const valid = parseOptionalText(input[name], name);
		if (!valid.ok) return fail(valid.error, 400);
		fields[name] = valid.value;
	}
	return fields;
}

export class NumismaticsService {
	numismaticsRepo: NumismaticsRepo;
	storage: NumismaticsImageStorage;

	constructor(numismaticsRepo?: NumismaticsRepo, storage?: NumismaticsImageStorage) {
		this.numismaticsRepo = numismaticsRepo ?? new NumismaticsRepo(getSql());
		this.storage = storage ?? new NumismaticsImageStorage();
	}

	async listItems(): Promise<Result<NumismaticItem[]> | Error> {
		try {
			const items = await this.numismaticsRepo.findAll();
			return { ok: true, data: items, code: 200 };
		} catch (error) {
			log.error('Error listing numismatics:', error);
			return fail('Failed to list numismatics', 500);
		}
	}

	async createItem(creatorSub: string, input: unknown): Promise<Result<NumismaticItem> | Error> {
		if (!creatorSub) return fail('creatorSub is required', 400);
		if (!isObject(input)) return fail('request body must be an object', 400);

		const title = parseText(input.title, 'title');
		if (!title.ok) return fail(title.error, 400);
		const type = parseType(input.type);
		if (!type.ok) return fail(type.error, 400);
		const region = parseRegion(input.region);
		if (!region.ok) return fail(region.error, 400);
		const code = parseCode(input.code);
		if (!code.ok) return fail(code.error, 400);
		const fields = parseFields(input);
		if ('ok' in fields) return fields;
		const create = {
			...fields,
			title: title.value,
			type: type.value,
			region: region.value,
			code: code.value
		};

		try {
			const item = await this.numismaticsRepo.create(creatorSub, create);
			return { ok: true, data: item, code: 201 };
		} catch (error) {
			log.error('Error creating numismatic item:', error);
			return fail('Failed to create item', 500);
		}
	}

	async updateItem(id: string, input: unknown): Promise<Result<NumismaticItem> | Error> {
		const validId = parseId(id, 'numismaticId');
		if (!validId.ok) return fail(validId.error, 400);
		if (!isObject(input)) return fail('request body must be an object', 400);

		const changes = parseFields(input);
		if ('ok' in changes) return changes;
		if (Object.keys(changes).length === 0) return fail('no changes provided', 400);

		try {
			const item = await this.numismaticsRepo.update(validId.value, changes);
			if (!item) return fail('Item not found', 404);
			return { ok: true, data: item, code: 200 };
		} catch (error) {
			log.error('Error updating numismatic item:', error);
			return fail('Failed to update item', 500);
		}
	}

	async deleteItem(id: string): Promise<Result<null> | Error> {
		const validId = parseId(id, 'numismaticId');
		if (!validId.ok) return fail(validId.error, 400);

		try {
			const deleted = await this.numismaticsRepo.delete(validId.value);
			if (!deleted) return fail('Item not found', 404);
			for (const file of [deleted.obverse_image, deleted.reverse_image]) {
				if (file) await this.removeFile(file);
			}
			return { ok: true, data: null, code: 204 };
		} catch (error) {
			log.error('Error deleting numismatic item:', error);
			return fail('Failed to delete item', 500);
		}
	}

	async setImage(id: string, side: string, file: File): Promise<Result<NumismaticItem> | Error> {
		const validId = parseId(id, 'numismaticId');
		if (!validId.ok) return fail(validId.error, 400);
		if (!(IMAGE_SIDES as readonly string[]).includes(side)) {
			return fail(`side must be one of: ${IMAGE_SIDES.join(', ')}`, 400);
		}

		let saved: string | null = null;
		try {
			if (!(await this.numismaticsRepo.findById(validId.value))) return fail('Item not found', 404);
			if (file.size === 0) return fail('Image is empty', 400);
			if (file.size > MAX_IMAGE_BYTES) return fail('Image is too large', 413);

			saved = await this.storage.save(Buffer.from(await file.arrayBuffer()));
			if (!saved) return fail('Image must be a JPEG, PNG or WebP image', 415);

			const updated = await this.numismaticsRepo.setImage(validId.value, side as ImageSide, saved);
			if (!updated) {
				await this.removeFile(saved);
				return fail('Item not found', 404);
			}
			if (updated.previous) await this.removeFile(updated.previous);
			return { ok: true, data: updated.item, code: 200 };
		} catch (error) {
			log.error('Error saving numismatic image:', error);
			if (saved) await this.removeFile(saved);
			return fail('Failed to save image', 500);
		}
	}

	async readImage(fileName: string): Promise<Result<Image> | Error> {
		try {
			// only names stored on a row are read, which also blocks path traversal
			if (!(await this.numismaticsRepo.findByImage(fileName))) {
				return fail('Image not found', 404);
			}
			const data = await this.storage.read(fileName);
			if (!data) return fail('Image not found', 404);
			const contentType = CONTENT_TYPES[fileName.split('.').pop() ?? ''];
			return {
				ok: true,
				data: { data, contentType: contentType ?? 'application/octet-stream' },
				code: 200
			};
		} catch (error) {
			log.error('Error reading numismatic image:', error);
			return fail('Failed to read image', 500);
		}
	}

	/** a leftover file is not worth failing a request that already changed the database */
	private async removeFile(file: string): Promise<void> {
		try {
			await this.storage.remove(file);
		} catch (error) {
			log.error(`Error removing numismatic image ${file}:`, error);
		}
	}
}
