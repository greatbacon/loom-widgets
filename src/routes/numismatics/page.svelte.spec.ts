import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { invalidateAll } from '$app/navigation';
import Page from './+page.svelte';
import { MAX_IMAGE_BYTES, type NumismaticItem } from '$lib/system/numismatics/numismatic';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));

function stubFetch(...responses: Response[]) {
	const fetchStub = vi.fn<typeof fetch>(async () => responses.shift()!);
	vi.stubGlobal('fetch', fetchStub);
	return fetchStub;
}

const reply = (status: number, body: unknown = { id: 'c-new' }) =>
	new Response(status === 204 ? null : JSON.stringify(body), { status });

const requests = (fetchStub: ReturnType<typeof stubFetch>) =>
	fetchStub.mock.calls.map(([url, init]) => `${init?.method} ${url}`);

function chooseImage(label: string, size = 3) {
	const input = page.getByLabelText(label, { exact: true }).element() as HTMLInputElement;
	const transfer = new DataTransfer();
	transfer.items.add(new File([new Uint8Array(size)], 'coin.jpg', { type: 'image/jpeg' }));
	input.files = transfer.files;
}

async function startCreating(title = 'Dime', code = 'usd') {
	await page.getByRole('button', { name: 'Add item' }).click();
	await page.getByLabelText('Title').fill(title);
	await page.getByLabelText('Currency code').fill(code);
}

const submit = () => page.getByRole('button', { name: 'Create' }).click();

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

const makeItem = (overrides: Partial<NumismaticItem> = {}): NumismaticItem => ({
	id: 'c-1',
	creator_sub: 'u-1',
	title: 'Dime',
	type: 'coin',
	region: 'americas',
	code: 'USD',
	value: '10',
	issued: '1999',
	description: 'Silver, reeded',
	link: '',
	obverse_image: null,
	reverse_image: null,
	created_at: new Date('2026-01-01T00:00:00Z'),
	updated_at: null,
	...overrides
});

const makeData = (items: NumismaticItem[] = [], error: string | null = null, canEdit = false) => ({
	items,
	canEdit,
	error
});

const editable = (items: NumismaticItem[] = []) => makeData(items, null, true);

describe('/numismatics/+page.svelte', () => {
	it('shows the fields of an item', async () => {
		render(Page, { data: makeData([makeItem()]) });

		const card = page.getByRole('article', { name: 'Dime' });
		await expect.element(card.getByRole('heading', { name: 'Dime' })).toBeInTheDocument();
		await expect.element(card.getByText('Coin')).toBeInTheDocument();
		await expect.element(card.getByText('USD $ 10 -- Issued in 1999')).toBeInTheDocument();
		await expect.element(card.getByText('Silver, reeded')).toBeInTheDocument();
	});

	it('formats the subtitle without value, issued or a known symbol', async () => {
		render(Page, {
			data: makeData([
				makeItem({ id: 'a', title: 'A', value: '', issued: '' }),
				makeItem({ id: 'b', title: 'B', code: 'ZZZ', value: '???', issued: '???', type: 'bill' })
			])
		});

		await expect
			.element(page.getByRole('article', { name: 'A' }).getByText('USD $'))
			.toBeInTheDocument();
		await expect.element(page.getByText('ZZZ ??? -- Issued in ???')).toBeInTheDocument();
		await expect.element(page.getByText('Bill')).toBeInTheDocument();
	});

	it('shows a tab per region with its item count', async () => {
		render(Page, {
			data: makeData([
				makeItem({ id: 'p', title: 'Pacific one', region: 'pacific' }),
				makeItem({ id: 'a', title: 'America one' }),
				makeItem({ id: 'a2', title: 'America two' })
			])
		});

		await expect.element(page.getByRole('button', { name: 'Americas (2)' })).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Europe & Africa (0)' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Pacific (1)' })).toBeInTheDocument();
	});

	it('shows only the selected region, starting on the first one with items', async () => {
		render(Page, {
			data: makeData([
				makeItem({ id: 'p', title: 'Pacific one', region: 'pacific' }),
				makeItem({ id: 'e', title: 'Euro one', region: 'europeAfrica' })
			])
		});

		await expect.element(page.getByRole('article', { name: 'Euro one' })).toBeInTheDocument();
		await expect
			.element(page.getByRole('article', { name: 'Pacific one' }))
			.not.toBeInTheDocument();

		await page.getByRole('button', { name: 'Pacific (1)' }).click();

		await expect.element(page.getByRole('article', { name: 'Pacific one' })).toBeInTheDocument();
		await expect.element(page.getByRole('article', { name: 'Euro one' })).not.toBeInTheDocument();
	});

	it('says when the selected region is empty', async () => {
		render(Page, { data: makeData([makeItem()]) });

		await page.getByRole('button', { name: 'Pacific (0)' }).click();

		await expect.element(page.getByText('No items in this region')).toBeInTheDocument();
		await expect.element(page.getByRole('article')).not.toBeInTheDocument();
	});

	it('shows both images side by side, linked to the full file', async () => {
		render(Page, {
			data: makeData([makeItem({ obverse_image: 'o.jpg', reverse_image: 'r.png' })])
		});

		const obverse = page.getByRole('img', { name: 'Dime obverse' });
		await expect.element(obverse).toHaveAttribute('src', '/numismatics/images/o.jpg');
		await expect.element(obverse).toHaveAttribute('loading', 'lazy');
		await expect
			.element(page.getByRole('img', { name: 'Dime reverse' }))
			.toHaveAttribute('src', '/numismatics/images/r.png');
		const link = page.getByRole('link', { name: 'Dime obverse' });
		await expect.element(link).toHaveAttribute('href', '/numismatics/images/o.jpg');
		await expect.element(link).toHaveAttribute('target', '_blank');
	});

	it('shows a placeholder for each missing image', async () => {
		render(Page, { data: makeData([makeItem({ obverse_image: 'o.jpg' })]) });

		await expect.element(page.getByText('No reverse image')).toBeInTheDocument();
		await expect.element(page.getByText('No obverse image')).not.toBeInTheDocument();
	});

	it('renders the link only when set', async () => {
		render(Page, { data: makeData([makeItem({ link: 'https://example.com/dime' })]) });

		const link = page.getByRole('link', { name: 'Learn more' });
		await expect.element(link).toHaveAttribute('href', 'https://example.com/dime');
		await expect.element(link).toHaveAttribute('rel', 'noopener noreferrer');
	});

	it('has no Learn more link without a link', async () => {
		render(Page, { data: makeData([makeItem()]) });

		await expect.element(page.getByRole('heading', { name: 'Dime' })).toBeInTheDocument();
		await expect.element(page.getByRole('link', { name: 'Learn more' })).not.toBeInTheDocument();
	});

	it('shows the empty state', async () => {
		render(Page, { data: makeData() });

		await expect.element(page.getByText('No items yet')).toBeInTheDocument();
	});

	it('shows the error instead of the empty state', async () => {
		render(Page, { data: makeData([], 'Failed to list numismatics') });

		await expect.element(page.getByText('Failed to list numismatics')).toBeInTheDocument();
		await expect.element(page.getByText('No items yet')).not.toBeInTheDocument();
	});

	it('shows no controls when the user cannot edit', async () => {
		render(Page, { data: makeData([makeItem()]) });

		await expect.element(page.getByRole('heading', { name: 'Dime' })).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: /Add|Edit|Delete/ }))
			.not.toBeInTheDocument();
	});

	it('shows Add item only when the user can edit', async () => {
		render(Page, { data: editable() });

		await expect.element(page.getByRole('button', { name: 'Add item' })).toBeInTheDocument();
	});

	it('opens the create form in a modal that Cancel closes', async () => {
		render(Page, { data: editable() });
		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();

		await startCreating();
		await expect.element(page.getByRole('dialog').getByLabelText('Title')).toBeInTheDocument();
		await page.getByRole('button', { name: 'Cancel' }).click();

		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
	});

	it('creates an item, then uploads each chosen image', async () => {
		const fetchStub = stubFetch(reply(201), reply(200), reply(200));
		render(Page, { data: editable() });

		await startCreating();
		chooseImage('Obverse');
		chooseImage('Reverse');
		await submit();

		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(requests(fetchStub)).toEqual([
			'POST /numismatics',
			'PUT /numismatics/c-new/image/obverse',
			'PUT /numismatics/c-new/image/reverse'
		]);
		expect(JSON.parse(fetchStub.mock.calls[0][1]?.body as string)).toEqual({
			title: 'Dime',
			type: 'coin',
			region: 'americas',
			code: 'usd',
			value: '',
			issued: '',
			description: '',
			link: ''
		});
		expect((fetchStub.mock.calls[1][1]?.body as FormData).get('image')).toBeInstanceOf(File);
		expect(invalidateAll).toHaveBeenCalledOnce();
	});

	it('PATCHes rather than POSTs again when retrying a failed upload', async () => {
		const fetchStub = stubFetch(
			reply(201),
			reply(415, { message: 'Image must be a JPEG, PNG or WebP image' }),
			reply(200),
			reply(200)
		);
		render(Page, { data: editable() });

		await startCreating();
		chooseImage('Obverse');
		await submit();

		await expect
			.element(page.getByText('Obverse: Image must be a JPEG, PNG or WebP image'))
			.toBeInTheDocument();

		await submit();

		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(requests(fetchStub)).toEqual([
			'POST /numismatics',
			'PUT /numismatics/c-new/image/obverse',
			'PATCH /numismatics/c-new',
			'PUT /numismatics/c-new/image/obverse'
		]);
	});

	it('sends nothing for an oversize image', async () => {
		const fetchStub = stubFetch();
		render(Page, { data: editable() });

		await startCreating();
		chooseImage('Reverse', MAX_IMAGE_BYTES + 1);
		await submit();

		await expect.element(page.getByText(/Reverse image is too large/)).toBeInTheDocument();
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

	it('edits an item, sending all fields, including emptied ones', async () => {
		const fetchStub = stubFetch(reply(200, { id: 'c-1' }));
		render(Page, { data: editable([makeItem()]) });

		await page.getByRole('button', { name: 'Edit item' }).click();
		await expect.element(page.getByLabelText('Title')).toHaveValue('Dime');
		await page.getByLabelText('Issued').fill('');
		await page.getByRole('button', { name: 'Save' }).click();

		await expect.element(page.getByRole('button', { name: 'Edit item' })).toBeInTheDocument();
		expect(requests(fetchStub)).toEqual(['PATCH /numismatics/c-1']);
		expect(JSON.parse(fetchStub.mock.calls[0][1]?.body as string)).toEqual({
			title: 'Dime',
			type: 'coin',
			region: 'americas',
			code: 'USD',
			value: '10',
			issued: '',
			description: 'Silver, reeded',
			link: ''
		});
	});

	it('deletes an item after confirmation', async () => {
		const confirmStub = vi.fn(() => true);
		vi.stubGlobal('confirm', confirmStub);
		const fetchStub = stubFetch(reply(204));
		render(Page, { data: editable([makeItem()]) });

		await page.getByRole('button', { name: 'Delete item' }).click();

		await vi.waitFor(() => expect(invalidateAll).toHaveBeenCalled());
		expect(confirmStub).toHaveBeenCalledWith('Delete "Dime"? Both images are removed permanently.');
		expect(requests(fetchStub)).toEqual(['DELETE /numismatics/c-1']);
	});

	it('does not delete when the confirmation is cancelled', async () => {
		vi.stubGlobal(
			'confirm',
			vi.fn(() => false)
		);
		const fetchStub = stubFetch();
		render(Page, { data: editable([makeItem()]) });

		await page.getByRole('button', { name: 'Delete item' }).click();

		expect(fetchStub).not.toHaveBeenCalled();
	});
});
