import { error } from '@sveltejs/kit';
import { NumismaticsService } from '$lib/system/numismatics/numismaticsService.server';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const result = await new NumismaticsService().readImage(params.file);

	if (!result.ok) {
		error(result.code, result.error);
	}

	return new Response(new Uint8Array(result.data.data), {
		headers: {
			'Content-Type': result.data.contentType,
			// a file name never gets new content: every upload has a new name
			'Cache-Control': 'private, max-age=31536000, immutable'
		}
	});
};
