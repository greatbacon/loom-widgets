import type {
	ImageSide,
	NumismaticRegion,
	NumismaticType
} from '$lib/system/numismatics/numismatic';

export const TYPE_LABELS: Record<NumismaticType, string> = {
	coin: 'Coin',
	bill: 'Bill'
};

export const REGION_LABELS: Record<NumismaticRegion, string> = {
	americas: 'Americas',
	europeAfrica: 'Europe & Africa',
	pacific: 'Pacific'
};

export const SIDE_LABELS: Record<ImageSide, string> = {
	obverse: 'Obverse',
	reverse: 'Reverse'
};
