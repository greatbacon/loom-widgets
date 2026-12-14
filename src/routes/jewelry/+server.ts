import { error, json } from '@sveltejs/kit';
import { ADMIN_ROLES, requireRole } from '$lib/system/auth/roles.server';
import { JewelryService } from '$lib/system/jewelry/jewelryService.server';
import { readJsonBody } from '$lib/system/util/readJsonBody';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	requireRole(locals, ADMIN_ROLES);
	if (!locals.keycloakSubject) error(401, 'Unauthorized');
	const body = await readJsonBody(request);
	const result = await new JewelryService().createPiece(locals.keycloakSubject, body);
	if (!result.ok) error(result.code, result.error);
	return json(result.data, { status: result.code });
};
