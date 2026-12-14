export const JEWELRY_TYPES = [
	'ring',
	'watch',
	'necklace',
	'cufflink',
	'pin',
	'boloTie',
	'buckle',
	'knife'
] as const;
export type JewelryType = (typeof JEWELRY_TYPES)[number];

export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';

export interface JewelryFields {
	title: string;
	type: JewelryType;
	description: string;
	orig_owner: string;
	current_owner: string;
	made: string;
}

export type NewJewelryPiece = Pick<JewelryFields, 'title' | 'type'> & Partial<JewelryFields>;

export interface JewelryPiece extends JewelryFields {
	id: string;
	creator_sub: string;
	thumbnail: string | null;
	created_at: Date;
	updated_at: Date | null;
}
