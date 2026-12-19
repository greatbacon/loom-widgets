export interface PictureFrameAsset {
	id: string;
	filename: string;
	takenAt: string;
	type: string;
	thumbnailUrl: string;
	originalUrl: string;
	processed: boolean;
	active: boolean;
}

export interface PictureFrameAlbum {
	albumId: string;
	albumName: string;
	assets: PictureFrameAsset[];
}

export interface PictureFramePushResult {
	asset: {
		id: string;
		filename: string;
	};
	device: {
		width: number;
		height: number;
	};
	path: string;
}

export interface CropRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface ProcessedImageRow {
	asset_id: string;
	filename: string;
	crop_x: number;
	crop_y: number;
	crop_width: number;
	crop_height: number;
	device_width: number;
	device_height: number;
	file_path: string;
	created_at: Date;
	updated_at: Date | null;
	active: boolean;
}

export interface PictureFrameProcessResult {
	asset: { id: string; filename: string };
	crop: CropRect;
	device: { width: number; height: number };
}

export interface PictureFrameBatchResult {
	processedCount: number;
	failedCount: number;
}

// Bloomin8 frame resolution, used when the frame can't be reached.
export const DEFAULT_DEVICE_DIMENSIONS = { width: 1200, height: 1600 } as const;
