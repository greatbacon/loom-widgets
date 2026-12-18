export const NUMISMATIC_TYPES = ['coin', 'bill'] as const;
export type NumismaticType = (typeof NUMISMATIC_TYPES)[number];

export const NUMISMATIC_REGIONS = ['americas', 'europeAfrica', 'pacific'] as const;
export type NumismaticRegion = (typeof NUMISMATIC_REGIONS)[number];

export const IMAGE_SIDES = ['obverse', 'reverse'] as const;
export type ImageSide = (typeof IMAGE_SIDES)[number];

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';

export interface NumismaticFields {
	title: string;
	type: NumismaticType;
	region: NumismaticRegion;
	code: string;
	value: string;
	issued: string;
	description: string;
	link: string;
}

export type NewNumismaticItem = Pick<NumismaticFields, 'title' | 'type' | 'region' | 'code'> &
	Partial<NumismaticFields>;

export interface NumismaticItem extends NumismaticFields {
	id: string;
	creator_sub: string;
	obverse_image: string | null;
	reverse_image: string | null;
	created_at: Date;
	updated_at: Date | null;
}

/** Display symbols for known currency codes; unknown codes show no symbol */
export const CURRENCY_SYMBOLS: Record<string, string> = {
	ARS: '$',
	ATS: 'S',
	AUD: '$',
	BRC: 'Cz$',
	CAD: '$',
	CDF: 'FC',
	CHF: 'fr',
	CLP: '$',
	CZK: 'Kč',
	DDM: 'M',
	DEM: 'DM',
	EUR: '€',
	FRF: 'Fr',
	GBP: '£',
	HKD: '$',
	JPY: '¥',
	MXN: '$',
	NZD: '$',
	PHP: '₱',
	SGD: '$',
	USD: '$',
	XXX: '?'
};
