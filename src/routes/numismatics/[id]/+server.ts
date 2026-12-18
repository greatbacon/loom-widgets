import { error, json } from '@sveltejs/kit';
import { ADMIN_ROLES, requireRole } from '$lib/system/auth/roles.server';
import { NumismaticsService } from '$lib/system/numismatics/numismaticsService.server';
import { readJsonBody } from '$lib/system/util/readJsonBody';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	requireRole(locals, ADMIN_ROLES);
	const body = await readJsonBody(request);
	const result = await new NumismaticsService().updateItem(params.id, body);
	if (!result.ok) error(result.code, result.error);
	return json(result.data);
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	requireRole(locals, ADMIN_ROLES);
	const result = await new NumismaticsService().deleteItem(params.id);
	if (!result.ok) error(result.code, result.error);
	return new Response(null, { status: 204 });
};
