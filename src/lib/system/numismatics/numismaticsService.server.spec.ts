import { describe, it, expect, beforeEach } from 'vitest';
import sinon from 'sinon';
import { NumismaticsService } from './numismaticsService.server';
import type { NumismaticsRepo } from './numismaticsRepo';
import type { NumismaticsImageStorage } from './numismaticsImageStorage.server';
import { MAX_IMAGE_BYTES, type NumismaticItem } from './numismatic';

const ID = '123e4567-e89b-12d3-a456-426614174000';
const NEW_FILE = 'new.jpg';
const OLD_FILE = 'old.png';
const OTHER_FILE = 'other.webp';

const makeItem = (overrides: Partial<NumismaticItem> = {}): NumismaticItem => ({
	id: ID,
	creator_sub: 'kc-user-1',
	title: 'Dime',
	type: 'coin',
	region: 'americas',
	code: 'USD',
	value: '10',
	issued: '1999',
	description: '',
	link: '',
	obverse_image: null,
	reverse_image: null,
	created_at: new Date('2026-01-01T00:00:00Z'),
	updated_at: null,
	...overrides
});

const image = (size = 3) => new File([new Uint8Array(size)], 'p.jpg', { type: 'image/jpeg' });
const valid = { title: 'Dime', type: 'coin', region: 'americas', code: 'usd' };

type Stubs<K extends string> = Record<K, sinon.SinonStub>;

describe('NumismaticsService', () => {
	let repo: Stubs<
		'findAll' | 'findById' | 'findByImage' | 'create' | 'update' | 'setImage' | 'delete'
	>;
	let storage: Stubs<'save' | 'read' | 'remove'>;
	let service: NumismaticsService;

	beforeEach(() => {
		repo = {
			findAll: sinon.stub(),
			findById: sinon.stub().resolves(makeItem()),
			findByImage: sinon.stub(),
			create: sinon.stub(),
			update: sinon.stub(),
			setImage: sinon.stub(),
			delete: sinon.stub()
		};
		storage = {
			save: sinon.stub().resolves(NEW_FILE),
			read: sinon.stub(),
			remove: sinon.stub().resolves()
		};
		service = new NumismaticsService(
			repo as unknown as NumismaticsRepo,
			storage as unknown as NumismaticsImageStorage
		);
	});

	describe('listItems', () => {
		it('returns items and maps failure to 500', async () => {
			const items = [makeItem()];
			repo.findAll.resolves(items);
			expect(await service.listItems()).toEqual({ ok: true, data: items, code: 200 });
			repo.findAll.rejects(new Error('boom'));
			expect(await service.listItems()).toMatchObject({ ok: false, code: 500 });
		});
	});

	describe('createItem', () => {
		it('creates with 201, normalising code and ignoring unknown fields', async () => {
			const item = makeItem();
			repo.create.resolves(item);
			const result = await service.createItem('kc-user-1', {
				...valid,
				title: ' Dime ',
				value: '???',
				issued: ' 1999 ',
				link: ' https://example.com ',
				obverse_image: 'x.jpg'
			});
			expect(result).toEqual({ ok: true, data: item, code: 201 });
			expect(repo.create.firstCall.args).toEqual([
				'kc-user-1',
				{
					title: 'Dime',
					type: 'coin',
					region: 'americas',
					code: 'USD',
					value: '???',
					issued: '1999',
					link: 'https://example.com'
				}
			]);
		});

		it('rejects a bad body, missing/invalid required fields and bad optional fields', async () => {
			const inputs = [
				'x',
				null,
				[],
				{ ...valid, title: '  ' },
				{ ...valid, type: 'token' },
				{ ...valid, region: 'asia' },
				{ ...valid, code: 'US' },
				{ ...valid, code: undefined },
				{ ...valid, link: 'javascript:alert(1)' },
				{ ...valid, value: 5 }
			];
			for (const input of inputs) {
				expect(await service.createItem('kc-user-1', input)).toMatchObject({ code: 400 });
			}
			expect(await service.createItem('', valid)).toMatchObject({ code: 400 });
			expect(repo.create.called).toBe(false);
		});

		it('maps repo failure to 500', async () => {
			repo.create.rejects(new Error('boom'));
			expect(await service.createItem('kc-user-1', valid)).toMatchObject({ code: 500 });
		});
	});

	describe('updateItem', () => {
		it('updates and returns 200', async () => {
			const item = makeItem({ title: 'New' });
			repo.update.resolves(item);
			expect(await service.updateItem(ID, { title: 'New' })).toEqual({
				ok: true,
				data: item,
				code: 200
			});
			expect(repo.update.calledOnceWithExactly(ID, { title: 'New' })).toBe(true);
		});

		it('never sets image columns', async () => {
			repo.update.resolves(makeItem());
			await service.updateItem(ID, { issued: '', obverse_image: '../x', creator_sub: 'o' });
			expect(repo.update.firstCall.args[1]).toEqual({ issued: '' });
			expect(await service.updateItem(ID, { reverse_image: 'x.jpg' })).toEqual({
				ok: false,
				error: 'no changes provided',
				code: 400
			});
		});

		it('rejects a bad id, body or field', async () => {
			expect(await service.updateItem('bad', { title: 'T' })).toMatchObject({ code: 400 });
			expect(await service.updateItem(ID, null)).toMatchObject({ code: 400 });
			expect(await service.updateItem(ID, { title: '' })).toMatchObject({ code: 400 });
			expect(await service.updateItem(ID, { region: 'asia' })).toMatchObject({ code: 400 });
			expect(await service.updateItem(ID, { code: '1' })).toMatchObject({ code: 400 });
			expect(await service.updateItem(ID, { link: 'ftp://x' })).toMatchObject({ code: 400 });
			expect(repo.update.called).toBe(false);
		});

		it('returns 404 when missing and 500 on failure', async () => {
			repo.update.resolves(undefined);
			expect(await service.updateItem(ID, { title: 'T' })).toMatchObject({ code: 404 });
			repo.update.rejects(new Error('boom'));
			expect(await service.updateItem(ID, { title: 'T' })).toMatchObject({ code: 500 });
		});
	});

	describe('deleteItem', () => {
		it('deletes the row, then both files', async () => {
			repo.delete.resolves(makeItem({ obverse_image: OLD_FILE, reverse_image: OTHER_FILE }));
			expect(await service.deleteItem(ID)).toEqual({ ok: true, data: null, code: 204 });
			expect(storage.remove.args).toEqual([[OLD_FILE], [OTHER_FILE]]);
			expect(repo.delete.calledBefore(storage.remove)).toBe(true);
		});

		it('touches no file for an item without images', async () => {
			repo.delete.resolves(makeItem());
			expect(await service.deleteItem(ID)).toMatchObject({ code: 204 });
			expect(storage.remove.called).toBe(false);
		});

		it('succeeds when a file cannot be removed', async () => {
			repo.delete.resolves(makeItem({ obverse_image: OLD_FILE, reverse_image: OTHER_FILE }));
			storage.remove.rejects(new Error('EACCES'));
			expect(await service.deleteItem(ID)).toMatchObject({ ok: true, code: 204 });
			expect(storage.remove.callCount).toBe(2);
		});

		it('returns 400, 404 and 500', async () => {
			expect(await service.deleteItem('bad')).toMatchObject({ code: 400 });
			repo.delete.resolves(undefined);
			expect(await service.deleteItem(ID)).toMatchObject({ code: 404 });
			repo.delete.rejects(new Error('boom'));
			expect(await service.deleteItem(ID)).toMatchObject({ code: 500 });
			expect(storage.remove.called).toBe(false);
		});
	});

	describe('setImage', () => {
		it.each(['obverse', 'reverse'] as const)(
			'saves the %s, sets it and removes the previous file',
			async (side) => {
				const item = makeItem({ obverse_image: NEW_FILE });
				repo.setImage.resolves({ item, previous: OLD_FILE });
				expect(await service.setImage(ID, side, image())).toEqual({
					ok: true,
					data: item,
					code: 200
				});
				expect(repo.setImage.calledOnceWithExactly(ID, side, NEW_FILE)).toBe(true);
				expect(storage.remove.calledOnceWithExactly(OLD_FILE)).toBe(true);
			}
		);

		it('removes nothing for a first image', async () => {
			repo.setImage.resolves({ item: makeItem(), previous: null });
			expect(await service.setImage(ID, 'obverse', image())).toMatchObject({ code: 200 });
			expect(storage.remove.called).toBe(false);
		});

		it('still returns 200 when the old file cannot be removed', async () => {
			repo.setImage.resolves({ item: makeItem(), previous: OLD_FILE });
			storage.remove.rejects(new Error('EACCES'));
			expect(await service.setImage(ID, 'reverse', image())).toMatchObject({ ok: true });
		});

		it('rejects a bad id, bad side and missing item without touching storage', async () => {
			expect(await service.setImage('bad', 'obverse', image())).toMatchObject({ code: 400 });
			expect(await service.setImage(ID, 'front', image())).toMatchObject({ code: 400 });
			expect(await service.setImage(ID, '__proto__', image())).toMatchObject({ code: 400 });
			repo.findById.resolves(undefined);
			expect(await service.setImage(ID, 'obverse', image())).toMatchObject({ code: 404 });
			expect(storage.save.called).toBe(false);
		});

		it('rejects empty and oversize files without reading them', async () => {
			expect(await service.setImage(ID, 'obverse', image(0))).toMatchObject({ code: 400 });
			const big = image(MAX_IMAGE_BYTES + 1);
			const read = sinon.spy(big, 'arrayBuffer');
			expect(await service.setImage(ID, 'obverse', big)).toMatchObject({ code: 413 });
			expect(read.called).toBe(false);
			expect(storage.save.called).toBe(false);
		});

		it('returns 415 for an unaccepted image', async () => {
			storage.save.resolves(null);
			expect(await service.setImage(ID, 'obverse', image())).toMatchObject({ code: 415 });
			expect(repo.setImage.called).toBe(false);
		});

		it('removes the new file when setImage fails or finds no row', async () => {
			repo.setImage.rejects(new Error('boom'));
			expect(await service.setImage(ID, 'obverse', image())).toMatchObject({ code: 500 });
			repo.setImage.resolves(undefined);
			expect(await service.setImage(ID, 'obverse', image())).toMatchObject({ code: 404 });
			expect(storage.remove.args).toEqual([[NEW_FILE], [NEW_FILE]]);
		});

		it('maps lookup and save failures to 500', async () => {
			storage.save.rejects(new Error('ENOSPC'));
			expect(await service.setImage(ID, 'obverse', image())).toMatchObject({ code: 500 });
			repo.findById.rejects(new Error('boom'));
			expect(await service.setImage(ID, 'obverse', image())).toMatchObject({ code: 500 });
			expect(storage.remove.called).toBe(false);
		});
	});

	describe('readImage', () => {
		it.each([
			['a.jpg', 'image/jpeg'],
			['a.png', 'image/png'],
			['a.webp', 'image/webp']
		])('returns %s as %s', async (file, contentType) => {
			const data = Buffer.from('x');
			repo.findByImage.resolves(makeItem({ obverse_image: file }));
			storage.read.resolves(data);
			expect(await service.readImage(file)).toEqual({
				ok: true,
				data: { data, contentType },
				code: 200
			});
		});

		it('reads no file that no row refers to', async () => {
			repo.findByImage.resolves(undefined);
			expect(await service.readImage('../x')).toMatchObject({ code: 404 });
			expect(await service.readImage('../../etc/passwd')).toMatchObject({ code: 404 });
			expect(storage.read.called).toBe(false);
		});

		it('returns 404 for a missing file and 500 on failure', async () => {
			repo.findByImage.resolves(makeItem());
			storage.read.resolves(null);
			expect(await service.readImage('a.jpg')).toMatchObject({ code: 404 });
			storage.read.rejects(new Error('EIO'));
			expect(await service.readImage('a.jpg')).toMatchObject({ code: 500 });
		});
	});
});
