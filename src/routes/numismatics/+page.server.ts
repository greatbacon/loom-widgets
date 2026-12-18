import type { PageServerLoad } from './$types';
import { ADMIN_ROLES, hasAnyRole } from '$lib/system/auth/roles.server';
import { NumismaticsService } from '$lib/system/numismatics/numismaticsService.server';

export const load: PageServerLoad = async ({ locals }) => {
	const result = await new NumismaticsService().listItems();
	return {
		items: result.ok ? result.data : [],
		canEdit: hasAnyRole(locals.roles, ADMIN_ROLES),
		error: result.ok ? null : result.error
	};
};
