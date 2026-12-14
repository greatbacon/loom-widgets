import { describe, it, expect } from 'vitest';
import { JEWELRY_TYPES } from './jewelry';
import { parseOptionalText, parseType } from './validation';

describe('jewelry validation', () => {
	it('parseType accepts every known type', () => {
		for (const type of JEWELRY_TYPES) {
			expect(parseType(type)).toEqual({ ok: true, value: type });
		}
	});

	it('parseType rejects unknown and non-string values', () => {
		expect(parseType('crown')).toEqual({
			ok: false,
			error: `type must be one of: ${JEWELRY_TYPES.join(', ')}`
		});
		expect(parseType('').ok).toBe(false);
		expect(parseType(1).ok).toBe(false);
		expect(parseType(undefined).ok).toBe(false);
	});

	it('parseOptionalText trims and allows empty strings', () => {
		expect(parseOptionalText('  1950s ', 'made')).toEqual({ ok: true, value: '1950s' });
		expect(parseOptionalText('   ', 'made')).toEqual({ ok: true, value: '' });
	});

	it('parseOptionalText rejects non-strings and names the field', () => {
		for (const value of [null, undefined, 5, {}]) {
			expect(parseOptionalText(value, 'made')).toEqual({
				ok: false,
				error: 'made must be a string'
			});
		}
	});
});
