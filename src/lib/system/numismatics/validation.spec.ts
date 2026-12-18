import { describe, it, expect } from 'vitest';
import { NUMISMATIC_REGIONS, NUMISMATIC_TYPES } from './numismatic';
import { parseCode, parseLink, parseOptionalText, parseRegion, parseType } from './validation';

describe('numismatics validation', () => {
	it('parseType accepts known types and rejects others', () => {
		for (const type of NUMISMATIC_TYPES) expect(parseType(type)).toEqual({ ok: true, value: type });
		expect(parseType('token').ok).toBe(false);
		expect(parseType(1).ok).toBe(false);
	});

	it('parseRegion accepts known regions and rejects others', () => {
		for (const r of NUMISMATIC_REGIONS) expect(parseRegion(r)).toEqual({ ok: true, value: r });
		expect(parseRegion('asia').ok).toBe(false);
		expect(parseRegion(undefined).ok).toBe(false);
	});

	it('parseCode trims and upper-cases', () => {
		expect(parseCode(' usd ')).toEqual({ ok: true, value: 'USD' });
	});

	it('parseCode rejects anything but three letters', () => {
		for (const v of ['US', 'USDD', 'U5D', '', null, 5]) expect(parseCode(v).ok).toBe(false);
	});

	it('parseLink allows empty and http/https only', () => {
		expect(parseLink('  ')).toEqual({ ok: true, value: '' });
		expect(parseLink(' https://example.com/a ')).toEqual({
			ok: true,
			value: 'https://example.com/a'
		});
		expect(parseLink('http://example.com').ok).toBe(true);
		for (const v of ['javascript:alert(1)', 'ftp://x.com', 'not a url', 5, null]) {
			expect(parseLink(v).ok).toBe(false);
		}
	});

	it('parseOptionalText trims, keeps ??? and rejects non-strings', () => {
		expect(parseOptionalText(' ??? ', 'value')).toEqual({ ok: true, value: '???' });
		expect(parseOptionalText(5, 'value')).toEqual({ ok: false, error: 'value must be a string' });
	});
});
