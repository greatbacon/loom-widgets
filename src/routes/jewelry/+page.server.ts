import type { PageServerLoad } from './$types';
import { ADMIN_ROLES, hasAnyRole } from '$lib/system/auth/roles.server';
import { JewelryService } from '$lib/system/jewelry/jewelryService.server';

export const load: PageServerLoad = async ({ locals }) => {
	const result = await new JewelryService().listPieces();
	return {
		pieces: result.ok ? result.data : [],
		canEdit: hasAnyRole(locals.roles, ADMIN_ROLES),
		error: result.ok ? null : result.error
	};
};
