import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { invalidateAll } from '$app/navigation';
import Page from './+page.svelte';
import { MAX_PHOTO_BYTES, type JewelryPiece } from '$lib/system/jewelry/jewelry';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));

/** answers each call with the next response */
function stubFetch(...responses: Response[]) {
	const fetchStub = vi.fn<typeof fetch>(async () => responses.shift()!);
	vi.stubGlobal('fetch', fetchStub);
	return fetchStub;
}

const reply = (status: number, body: unknown = { id: 'p-new' }) =>
	new Response(status === 204 ? null : JSON.stringify(body), { status });

const requests = (fetchStub: ReturnType<typeof stubFetch>) =>
	fetchStub.mock.calls.map(([url, init]) => `${init?.method} ${url}`);

function choosePhoto(size = 3) {
	const input = page.getByLabelText('Photo').element() as HTMLInputElement;
	const transfer = new DataTransfer();
	transfer.items.add(new File([new Uint8Array(size)], 'ring.jpg', { type: 'image/jpeg' }));
	input.files = transfer.files;
}

async function startCreating(title = 'Signet') {
	await page.getByRole('button', { name: 'Add piece' }).click();
	await page.getByLabelText('Title').fill(title);
}

const submit = () => page.getByRole('button', { name: 'Create' }).click();

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

const makePiece = (overrides: Partial<JewelryPiece> = {}): JewelryPiece => ({
	id: 'p-1',
	creator_sub: 'u-1',
	title: 'Signet',
	type: 'boloTie',
	description: 'Gold, engraved',
	orig_owner: 'Ann',
	current_owner: 'Bob',
	made: '1950s',
	thumbnail: null,
	created_at: new Date('2026-01-01T00:00:00Z'),
	updated_at: null,
	...overrides
});

const makeData = (pieces: JewelryPiece[] = [], error: string | null = null, canEdit = false) => ({
	pieces,
	canEdit,
	error
});

const editable = (pieces: JewelryPiece[] = []) => makeData(pieces, null, true);

describe('/jewelry/+page.svelte', () => {
	it('shows the fields of each piece, without the current owner', async () => {
		render(Page, {
			data: makeData([makePiece(), makePiece({ id: 'p-2', title: 'Pocket watch' })])
		});

		const card = page.getByRole('article', { name: 'Signet' });
		await expect.element(card.getByRole('heading', { name: 'Signet' })).toBeInTheDocument();
		await expect.element(card.getByText('Bolo tie')).toBeInTheDocument();
		await expect.element(card.getByText('First acquired by Ann')).toBeInTheDocument();
		await expect.element(card.getByText('Estimated made in 1950s')).toBeInTheDocument();
		await expect.element(card.getByText('Gold, engraved')).toBeInTheDocument();
		await expect.element(card.getByText('Bob')).not.toBeInTheDocument();
		await expect.element(page.getByRole('article', { name: 'Pocket watch' })).toBeInTheDocument();
	});

	it('omits lines whose value is empty', async () => {
		render(Page, {
			data: makeData([makePiece({ orig_owner: '', made: '', description: '' })])
		});

		await expect.element(page.getByRole('heading', { name: 'Signet' })).toBeInTheDocument();
		await expect.element(page.getByText(/First acquired by/)).not.toBeInTheDocument();
		await expect.element(page.getByText(/Estimated made in/)).not.toBeInTheDocument();
	});

	it('links the photo to the full file in a new tab', async () => {
		render(Page, { data: makeData([makePiece({ thumbnail: 'abc.jpg' })]) });

		const link = page.getByRole('link', { name: 'Signet' });
		await expect.element(link).toHaveAttribute('href', '/jewelry/photos/abc.jpg');
		await expect.element(link).toHaveAttribute('target', '_blank');
		await expect.element(link).toHaveAttribute('rel', 'noopener');
		const image = page.getByRole('img', { name: 'Signet' });
		await expect.element(image).toHaveAttribute('src', '/jewelry/photos/abc.jpg');
		await expect.element(image).toHaveAttribute('loading', 'lazy');
		await expect.element(page.getByText('No photo')).not.toBeInTheDocument();
	});

	it('shows a placeholder for a piece without a photo', async () => {
		render(Page, { data: makeData([makePiece()]) });

		await expect.element(page.getByText('No photo')).toBeInTheDocument();
		await expect.element(page.getByRole('img')).not.toBeInTheDocument();
	});

	it('shows the empty state', async () => {
		render(Page, { data: makeData() });

		await expect.element(page.getByText('No pieces yet')).toBeInTheDocument();
	});

	it('shows the error instead of the empty state', async () => {
		render(Page, { data: makeData([], 'Failed to list jewelry') });

		await expect.element(page.getByText('Failed to list jewelry')).toBeInTheDocument();
		await expect.element(page.getByText('No pieces yet')).not.toBeInTheDocument();
	});

	it('shows no controls when the user cannot edit', async () => {
		render(Page, { data: makeData([makePiece()]) });

		await expect.element(page.getByRole('heading', { name: 'Signet' })).toBeInTheDocument();
		await expect.element(page.getByRole('button')).not.toBeInTheDocument();
	});

	it('opens the create form in a modal that Cancel closes', async () => {
		render(Page, { data: editable() });
		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();

		await startCreating();
		await expect.element(page.getByRole('dialog').getByLabelText('Title')).toBeInTheDocument();
		await page.getByRole('button', { name: 'Cancel' }).click();

		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
	});

	it('creates a piece, then uploads its photo', async () => {
		const fetchStub = stubFetch(reply(201), reply(200));
		render(Page, { data: editable() });

		await startCreating();
		choosePhoto();
		await submit();

		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(requests(fetchStub)).toEqual(['POST /jewelry', 'PUT /jewelry/p-new/photo']);
		const [, create] = fetchStub.mock.calls[0];
		expect(create?.headers).toEqual({ 'Content-Type': 'application/json' });
		expect(JSON.parse(create?.body as string)).toEqual({
			title: 'Signet',
			type: 'ring',
			description: '',
			orig_owner: '',
			current_owner: '',
			made: ''
		});
		const [, upload] = fetchStub.mock.calls[1];
		expect(upload?.headers).toBeUndefined();
		expect((upload?.body as FormData).get('photo')).toBeInstanceOf(File);
		expect(invalidateAll).toHaveBeenCalledOnce();
	});

	it('PATCHes rather than POSTs again when retrying a failed upload', async () => {
		const fetchStub = stubFetch(
			reply(201),
			reply(415, { message: 'Photo must be a JPEG, PNG or WebP image' }),
			reply(200),
			reply(200)
		);
		render(Page, { data: editable() });

		await startCreating();
		choosePhoto();
		await submit();

		await expect
			.element(page.getByText('Photo must be a JPEG, PNG or WebP image'))
			.toBeInTheDocument();
		expect(invalidateAll).toHaveBeenCalledOnce();

		await submit();

		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(requests(fetchStub)).toEqual([
			'POST /jewelry',
			'PUT /jewelry/p-new/photo',
			'PATCH /jewelry/p-new',
			'PUT /jewelry/p-new/photo'
		]);
	});

	it('sends nothing for an oversize photo', async () => {
		const fetchStub = stubFetch();
		render(Page, { data: editable() });

		await startCreating();
		choosePhoto(MAX_PHOTO_BYTES + 1);
		await submit();

		await expect.element(page.getByText(/Photo is too large/)).toBeInTheDocument();
		expect(fetchStub).not.toHaveBeenCalled();
	});

	it('treats a redirected response as an expired session', async () => {
		const response = new Response('<html></html>', { status: 200 });
		Object.defineProperty(response, 'redirected', { value: true });
		stubFetch(response);
		render(Page, { data: editable() });

		await startCreating();
		await submit();

		await expect.element(page.getByText(/Your session has expired/)).toBeInTheDocument();
		expect(invalidateAll).not.toHaveBeenCalled();
	});

	it('reads a 413 without a JSON body', async () => {
		stubFetch(reply(201), new Response('<html>413</html>', { status: 413 }));
		render(Page, { data: editable() });

		await startCreating();
		choosePhoto();
		await submit();

		await expect.element(page.getByText('Photo is too large')).toBeInTheDocument();
	});

	it('edits a piece, sending all fields, including emptied ones', async () => {
		const fetchStub = stubFetch(reply(200, { id: 'p-1' }));
		render(Page, { data: editable([makePiece()]) });

		await page.getByRole('button', { name: 'Edit piece' }).click();
		await expect.element(page.getByLabelText('Title')).toHaveValue('Signet');
		await page.getByLabelText('Made').fill('');
		await page.getByRole('button', { name: 'Save' }).click();

		await expect.element(page.getByRole('button', { name: 'Edit piece' })).toBeInTheDocument();
		expect(requests(fetchStub)).toEqual(['PATCH /jewelry/p-1']);
		expect(JSON.parse(fetchStub.mock.calls[0][1]?.body as string)).toEqual({
			title: 'Signet',
			type: 'boloTie',
			description: 'Gold, engraved',
			orig_owner: 'Ann',
			current_owner: 'Bob',
			made: ''
		});
		expect(invalidateAll).toHaveBeenCalledOnce();
	});

	it('deletes a piece after confirmation', async () => {
		const confirmStub = vi.fn(() => true);
		vi.stubGlobal('confirm', confirmStub);
		const fetchStub = stubFetch(reply(204));
		render(Page, { data: editable([makePiece()]) });

		await page.getByRole('button', { name: 'Delete piece' }).click();

		await vi.waitFor(() => expect(invalidateAll).toHaveBeenCalled());
		expect(confirmStub).toHaveBeenCalledWith('Delete "Signet"? Its photo is removed permanently.');
		expect(requests(fetchStub)).toEqual(['DELETE /jewelry/p-1']);
	});

	it('does not delete when the confirmation is cancelled', async () => {
		vi.stubGlobal(
			'confirm',
			vi.fn(() => false)
		);
		const fetchStub = stubFetch();
		render(Page, { data: editable([makePiece()]) });

		await page.getByRole('button', { name: 'Delete piece' }).click();

		expect(fetchStub).not.toHaveBeenCalled();
	});

	it('shows a delete error on the panel', async () => {
		vi.stubGlobal(
			'confirm',
			vi.fn(() => true)
		);
		stubFetch(reply(404, { message: 'Piece not found' }));
		render(Page, { data: editable([makePiece()]) });

		await page.getByRole('button', { name: 'Delete piece' }).click();

		const card = page.getByRole('article', { name: 'Signet' });
		await expect.element(card.getByText('Piece not found')).toBeInTheDocument();
		expect(invalidateAll).not.toHaveBeenCalled();
	});
});
