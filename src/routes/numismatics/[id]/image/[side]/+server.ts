import { error, json } from '@sveltejs/kit';
import { ADMIN_ROLES, requireRole } from '$lib/system/auth/roles.server';
import { NumismaticsService } from '$lib/system/numismatics/numismaticsService.server';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request, locals }) => {
	requireRole(locals, ADMIN_ROLES);
	const form = await request.formData().catch((cause) => {
		// adapter-node fails the body stream when it is over BODY_SIZE_LIMIT
		if (cause?.status === 413) error(413, 'Image is too large');
		error(400, 'Invalid upload');
	});
	const file = form.get('image');
	if (!(file instanceof File)) error(400, 'image is required');
	const result = await new NumismaticsService().setImage(params.id, params.side, file);
	if (!result.ok) error(result.code, result.error);
	return json(result.data);
};
