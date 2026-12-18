import type { Validated } from '$lib/system/util/validation';
import {
	NUMISMATIC_REGIONS,
	NUMISMATIC_TYPES,
	type NumismaticRegion,
	type NumismaticType
} from './numismatic';

export function parseType(value: unknown): Validated<NumismaticType> {
	if (typeof value === 'string' && (NUMISMATIC_TYPES as readonly string[]).includes(value)) {
		return { ok: true, value: value as NumismaticType };
	}
	return { ok: false, error: `type must be one of: ${NUMISMATIC_TYPES.join(', ')}` };
}

export function parseRegion(value: unknown): Validated<NumismaticRegion> {
	if (typeof value === 'string' && (NUMISMATIC_REGIONS as readonly string[]).includes(value)) {
		return { ok: true, value: value as NumismaticRegion };
	}
	return { ok: false, error: `region must be one of: ${NUMISMATIC_REGIONS.join(', ')}` };
}

export function parseCode(value: unknown): Validated<string> {
	const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
	return /^[A-Z]{3}$/.test(code)
		? { ok: true, value: code }
		: { ok: false, error: 'code must be a 3 letter currency code' };
}

export function parseLink(value: unknown): Validated<string> {
	if (typeof value !== 'string') return { ok: false, error: 'link must be a string' };
	const link = value.trim();
	if (link === '') return { ok: true, value: '' };
	try {
		const { protocol } = new URL(link);
		if (protocol === 'http:' || protocol === 'https:') return { ok: true, value: link };
	} catch {
		// fall through
	}
	return { ok: false, error: 'link must be an http or https URL' };
}

export function parseOptionalText(value: unknown, field: string): Validated<string> {
	return typeof value === 'string'
		? { ok: true, value: value.trim() }
		: { ok: false, error: `${field} must be a string` };
}
