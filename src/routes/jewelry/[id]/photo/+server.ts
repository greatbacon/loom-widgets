import { error, json } from '@sveltejs/kit';
import { ADMIN_ROLES, requireRole } from '$lib/system/auth/roles.server';
import { JewelryService } from '$lib/system/jewelry/jewelryService.server';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request, locals }) => {
	requireRole(locals, ADMIN_ROLES);
	const form = await request.formData().catch((cause) => {
		// adapter-node fails the body stream when it is over BODY_SIZE_LIMIT
		if (cause?.status === 413) error(413, 'Photo is too large');
		error(400, 'Invalid upload');
	});
	const file = form.get('photo');
	if (!(file instanceof File)) error(400, 'photo is required');
	const result = await new JewelryService().setPhoto(params.id, file);
	if (!result.ok) error(result.code, result.error);
	return json(result.data);
};
