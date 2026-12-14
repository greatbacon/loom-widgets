import { describe, it, expect, beforeEach } from 'vitest';
import sinon from 'sinon';
import { JewelryService } from './jewelryService.server';
import type { JewelryRepo } from './jewelryRepo';
import type { JewelryPhotoStorage } from './jewelryPhotoStorage.server';
import { MAX_PHOTO_BYTES, type JewelryPiece } from './jewelry';

const ID = '123e4567-e89b-12d3-a456-426614174000';
const NEW_FILE = 'new.jpg';
const OLD_FILE = 'old.png';

const makePiece = (overrides: Partial<JewelryPiece> = {}): JewelryPiece => ({
	id: ID,
	creator_sub: 'kc-user-1',
	title: 'Signet',
	type: 'ring',
	description: '',
	orig_owner: '',
	current_owner: '',
	made: '',
	thumbnail: null,
	created_at: new Date('2026-01-01T00:00:00Z'),
	updated_at: null,
	...overrides
});

const photo = (size = 3) => new File([new Uint8Array(size)], 'p.jpg', { type: 'image/jpeg' });

type Stubs<K extends string> = Record<K, sinon.SinonStub>;

describe('JewelryService', () => {
	let repo: Stubs<
		'findAll' | 'findById' | 'findByThumbnail' | 'create' | 'update' | 'setThumbnail' | 'delete'
	>;
	let storage: Stubs<'save' | 'read' | 'remove'>;
	let service: JewelryService;

	beforeEach(() => {
		repo = {
			findAll: sinon.stub(),
			findById: sinon.stub().resolves(makePiece()),
			findByThumbnail: sinon.stub(),
			create: sinon.stub(),
			update: sinon.stub(),
			setThumbnail: sinon.stub(),
			delete: sinon.stub()
		};
		storage = {
			save: sinon.stub().resolves(NEW_FILE),
			read: sinon.stub(),
			remove: sinon.stub().resolves()
		};
		service = new JewelryService(
			repo as unknown as JewelryRepo,
			storage as unknown as JewelryPhotoStorage
		);
	});

	describe('listPieces', () => {
		it('returns pieces', async () => {
			const pieces = [makePiece()];
			repo.findAll.resolves(pieces);
			expect(await service.listPieces()).toEqual({ ok: true, data: pieces, code: 200 });
		});

		it('maps repo failure to 500', async () => {
			repo.findAll.rejects(new Error('boom'));
			expect(await service.listPieces()).toEqual({
				ok: false,
				error: 'Failed to list jewelry',
				code: 500
			});
		});
	});

	describe('createPiece', () => {
		it('creates with 201 and trims text', async () => {
			const piece = makePiece();
			repo.create.resolves(piece);
			const result = await service.createPiece('kc-user-1', {
				title: ' Signet ',
				type: 'ring',
				made: ' 1950s ',
				description: '',
				thumbnail: 'x.jpg'
			});
			expect(result).toEqual({ ok: true, data: piece, code: 201 });
			expect(repo.create.firstCall.args).toEqual([
				'kc-user-1',
				{ title: 'Signet', type: 'ring', made: '1950s', description: '' }
			]);
		});

		it('rejects a bad body, missing title, bad type and missing creator', async () => {
			const inputs = [
				'x',
				null,
				[],
				{ type: 'ring' },
				{ title: '  ', type: 'ring' },
				{ title: 'T' },
				{ title: 'T', type: 'crown' },
				{ title: 'T', type: 'ring', made: 1950 }
			];
			for (const input of inputs) {
				expect(await service.createPiece('kc-user-1', input)).toMatchObject({ code: 400 });
			}
			expect(await service.createPiece('', { title: 'T', type: 'ring' })).toMatchObject({
				code: 400
			});
			expect(repo.create.called).toBe(false);
		});

		it('maps repo failure to 500', async () => {
			repo.create.rejects(new Error('boom'));
			expect(await service.createPiece('kc-user-1', { title: 'T', type: 'ring' })).toMatchObject({
				code: 500
			});
		});
	});

	describe('updatePiece', () => {
		it('updates and returns 200', async () => {
			const piece = makePiece({ title: 'New' });
			repo.update.resolves(piece);
			expect(await service.updatePiece(ID, { title: 'New' })).toEqual({
				ok: true,
				data: piece,
				code: 200
			});
			expect(repo.update.calledOnceWithExactly(ID, { title: 'New' })).toBe(true);
		});

		it('never sets the thumbnail', async () => {
			repo.update.resolves(makePiece());
			await service.updatePiece(ID, { made: '', thumbnail: '../x', creator_sub: 'other' });
			expect(repo.update.firstCall.args[1]).toEqual({ made: '' });
			expect(await service.updatePiece(ID, { thumbnail: 'x.jpg' })).toEqual({
				ok: false,
				error: 'no changes provided',
				code: 400
			});
		});

		it('rejects a bad id, body or field', async () => {
			expect(await service.updatePiece('bad', { title: 'T' })).toMatchObject({ code: 400 });
			expect(await service.updatePiece(ID, null)).toMatchObject({ code: 400 });
			expect(await service.updatePiece(ID, { title: '' })).toMatchObject({ code: 400 });
			expect(await service.updatePiece(ID, { type: 'crown' })).toMatchObject({ code: 400 });
			expect(await service.updatePiece(ID, { made: null })).toMatchObject({ code: 400 });
			expect(repo.update.called).toBe(false);
		});

		it('returns 404 when missing and 500 on failure', async () => {
			repo.update.resolves(undefined);
			expect(await service.updatePiece(ID, { title: 'T' })).toMatchObject({ code: 404 });
			repo.update.rejects(new Error('boom'));
			expect(await service.updatePiece(ID, { title: 'T' })).toMatchObject({ code: 500 });
		});
	});

	describe('deletePiece', () => {
		it('deletes the row, then the file', async () => {
			repo.delete.resolves(makePiece({ thumbnail: OLD_FILE }));
			expect(await service.deletePiece(ID)).toEqual({ ok: true, data: null, code: 204 });
			expect(storage.remove.calledOnceWithExactly(OLD_FILE)).toBe(true);
			expect(repo.delete.calledBefore(storage.remove)).toBe(true);
		});

		it('touches no file for a piece without a photo', async () => {
			repo.delete.resolves(makePiece());
			expect(await service.deletePiece(ID)).toMatchObject({ code: 204 });
			expect(storage.remove.called).toBe(false);
		});

		it('succeeds when the file cannot be removed', async () => {
			repo.delete.resolves(makePiece({ thumbnail: OLD_FILE }));
			storage.remove.rejects(new Error('EACCES'));
			expect(await service.deletePiece(ID)).toMatchObject({ ok: true, code: 204 });
		});

		it('returns 400, 404 and 500', async () => {
			expect(await service.deletePiece('bad')).toMatchObject({ code: 400 });
			repo.delete.resolves(undefined);
			expect(await service.deletePiece(ID)).toMatchObject({ code: 404 });
			repo.delete.rejects(new Error('boom'));
			expect(await service.deletePiece(ID)).toMatchObject({ code: 500 });
			expect(storage.remove.called).toBe(false);
		});
	});

	describe('setPhoto', () => {
		it('saves the file, sets it and removes the previous one', async () => {
			const piece = makePiece({ thumbnail: NEW_FILE });
			repo.setThumbnail.resolves({ piece, previous: OLD_FILE });
			expect(await service.setPhoto(ID, photo())).toEqual({ ok: true, data: piece, code: 200 });
			expect(repo.setThumbnail.calledOnceWithExactly(ID, NEW_FILE)).toBe(true);
			expect(storage.remove.calledOnceWithExactly(OLD_FILE)).toBe(true);
		});

		it('removes nothing for a first photo', async () => {
			repo.setThumbnail.resolves({ piece: makePiece(), previous: null });
			expect(await service.setPhoto(ID, photo())).toMatchObject({ code: 200 });
			expect(storage.remove.called).toBe(false);
		});

		it('still returns 200 when the old file cannot be removed', async () => {
			repo.setThumbnail.resolves({ piece: makePiece(), previous: OLD_FILE });
			storage.remove.rejects(new Error('EACCES'));
			expect(await service.setPhoto(ID, photo())).toMatchObject({ ok: true, code: 200 });
		});

		it('rejects a bad id and a missing piece without touching storage', async () => {
			expect(await service.setPhoto('bad', photo())).toMatchObject({ code: 400 });
			repo.findById.resolves(undefined);
			expect(await service.setPhoto(ID, photo())).toMatchObject({ code: 404 });
			expect(storage.save.called).toBe(false);
		});

		it('rejects empty and oversize files without reading them', async () => {
			expect(await service.setPhoto(ID, photo(0))).toMatchObject({ code: 400 });
			const big = photo(MAX_PHOTO_BYTES + 1);
			const read = sinon.spy(big, 'arrayBuffer');
			expect(await service.setPhoto(ID, big)).toMatchObject({ code: 413 });
			expect(read.called).toBe(false);
			expect(storage.save.called).toBe(false);
		});

		it('returns 415 for an unaccepted image', async () => {
			storage.save.resolves(null);
			expect(await service.setPhoto(ID, photo())).toMatchObject({ code: 415 });
			expect(repo.setThumbnail.called).toBe(false);
		});

		it('removes the new file when setThumbnail fails or finds no row', async () => {
			repo.setThumbnail.rejects(new Error('boom'));
			expect(await service.setPhoto(ID, photo())).toMatchObject({ code: 500 });
			repo.setThumbnail.resolves(undefined);
			expect(await service.setPhoto(ID, photo())).toMatchObject({ code: 404 });
			expect(storage.remove.args).toEqual([[NEW_FILE], [NEW_FILE]]);
		});

		it('maps lookup and save failures to 500', async () => {
			storage.save.rejects(new Error('ENOSPC'));
			expect(await service.setPhoto(ID, photo())).toMatchObject({ code: 500 });
			repo.findById.rejects(new Error('boom'));
			expect(await service.setPhoto(ID, photo())).toMatchObject({ code: 500 });
			expect(storage.remove.called).toBe(false);
		});
	});

	describe('readPhoto', () => {
		it.each([
			['a.jpg', 'image/jpeg'],
			['a.png', 'image/png'],
			['a.webp', 'image/webp']
		])('returns %s as %s', async (file, contentType) => {
			const data = Buffer.from('x');
			repo.findByThumbnail.resolves(makePiece({ thumbnail: file }));
			storage.read.resolves(data);
			expect(await service.readPhoto(file)).toEqual({
				ok: true,
				data: { data, contentType },
				code: 200
			});
		});

		it('reads no file that no row refers to', async () => {
			repo.findByThumbnail.resolves(undefined);
			expect(await service.readPhoto('../../etc/passwd')).toMatchObject({ code: 404 });
			expect(storage.read.called).toBe(false);
		});

		it('returns 404 for a missing file and 500 on failure', async () => {
			repo.findByThumbnail.resolves(makePiece());
			storage.read.resolves(null);
			expect(await service.readPhoto('a.jpg')).toMatchObject({ code: 404 });
			storage.read.rejects(new Error('EIO'));
			expect(await service.readPhoto('a.jpg')).toMatchObject({ code: 500 });
		});
	});
});
