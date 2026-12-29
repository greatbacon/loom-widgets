import { env } from '$env/dynamic/private';

export interface ImmichAlbumAsset {
	id: string;
	originalFileName: string;
	fileCreatedAt: string;
	type: string;
}

export interface ImmichAlbum {
	id: string;
	albumName: string;
	assets: ImmichAlbumAsset[];
}

interface ImmichSearchResponse {
	assets: {
		items: ImmichAlbumAsset[];
		nextCursor: string | null;
	};
}

export class ImmichClient {
	constructor(
		private readonly baseUrl: string = env.IMMICH_URL!,
		private readonly apiKey: string = env.IMMICH_API_KEY!
	) {}

	async getAlbum(albumId: string): Promise<ImmichAlbum> {
		const response = await fetch(`${this.baseUrl}/api/albums/${albumId}`, {
			headers: { 'x-api-key': this.apiKey, Accept: 'application/json' }
		});

		if (!response.ok) {
			throw new Error(`Immich request failed: ${response.status} ${response.statusText}`);
		}

		const { id, albumName } = (await response.json()) as ImmichAlbum;
		return { id, albumName, assets: await this.listAlbumAssets(albumId) };
	}

	// Immich v3+ no longer includes assets in the album response. The `filter` shape
	// needs v3.2.0+; older servers may ignore it and return the whole library.
	private async listAlbumAssets(albumId: string): Promise<ImmichAlbumAsset[]> {
		const items: ImmichAlbumAsset[] = [];
		let cursor: string | undefined;

		do {
			const response = await fetch(`${this.baseUrl}/api/search/metadata`, {
				method: 'POST',
				headers: {
					'x-api-key': this.apiKey,
					Accept: 'application/json',
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					filter: {
						albumIds: { any: [albumId] },
						trashedAt: { eq: null },
						visibility: { in: ['timeline', 'archive'] }
					},
					size: 1000,
					cursor
				})
			});

			if (!response.ok) {
				throw new Error(`Immich request failed: ${response.status} ${response.statusText}`);
			}

			const { assets } = (await response.json()) as ImmichSearchResponse;
			items.push(...assets.items);
			cursor = assets.nextCursor ?? undefined;
		} while (cursor);

		return items;
	}

	async getAssetOriginal(assetId: string): Promise<{ data: ArrayBuffer; contentType: string }> {
		const response = await fetch(`${this.baseUrl}/api/assets/${assetId}/original`, {
			headers: { 'x-api-key': this.apiKey }
		});

		if (!response.ok) {
			throw new Error(`Immich request failed: ${response.status} ${response.statusText}`);
		}

		return {
			data: await response.arrayBuffer(),
			contentType: response.headers.get('content-type') ?? 'image/jpeg'
		};
	}

	async getAssetThumbnail(assetId: string): Promise<{ data: ArrayBuffer; contentType: string }> {
		const response = await fetch(`${this.baseUrl}/api/assets/${assetId}/thumbnail`, {
			headers: { 'x-api-key': this.apiKey }
		});

		if (!response.ok) {
			throw new Error(`Immich request failed: ${response.status} ${response.statusText}`);
		}

		return {
			data: await response.arrayBuffer(),
			contentType: response.headers.get('content-type') ?? 'image/jpeg'
		};
	}

	async getAssetPreview(assetId: string): Promise<{ data: ArrayBuffer; contentType: string }> {
		const response = await fetch(`${this.baseUrl}/api/assets/${assetId}/thumbnail?size=preview`, {
			headers: { 'x-api-key': this.apiKey }
		});

		if (!response.ok) {
			throw new Error(`Immich request failed: ${response.status} ${response.statusText}`);
		}

		return {
			data: await response.arrayBuffer(),
			contentType: response.headers.get('content-type') ?? 'image/jpeg'
		};
	}
}
