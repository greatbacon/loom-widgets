import type { Validated } from '$lib/system/util/validation';
import { JEWELRY_TYPES, type JewelryType } from './jewelry';

export function parseType(value: unknown): Validated<JewelryType> {
	if (typeof value === 'string' && (JEWELRY_TYPES as readonly string[]).includes(value)) {
		return { ok: true, value: value as JewelryType };
	}
	return { ok: false, error: `type must be one of: ${JEWELRY_TYPES.join(', ')}` };
}

export function parseOptionalText(value: unknown, field: string): Validated<string> {
	return typeof value === 'string'
		? { ok: true, value: value.trim() }
		: { ok: false, error: `${field} must be a string` };
}
