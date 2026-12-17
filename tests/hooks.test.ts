import { describe, expect, test } from 'vitest';
import { isPublicPath, sameOrigin } from '../src/hooks.server.ts';

describe('innlogging kreves', () => {
	test('bare helsesjekken, innloggingen og oppsettet er åpne', () => {
		expect(isPublicPath('/health')).toBe(true);
		expect(isPublicPath('/logg-inn/options')).toBe(true);
		expect(isPublicPath('/oppsett/verify')).toBe(true);
		expect(isPublicPath('/')).toBe(false);
		expect(isPublicPath('/logg-ut')).toBe(false);
		expect(isPublicPath('/healthx')).toBe(false);
	});
});

describe('samme opphav', () => {
	test('Origin må ha samme vert', () => {
		expect(sameOrigin('https://sentralen.krto.no', null, 'sentralen.krto.no')).toBe(true);
		expect(sameOrigin('https://ond.example', null, 'sentralen.krto.no')).toBe(false);
		expect(sameOrigin(null, 'same-origin', 'sentralen.krto.no')).toBe(true);
		expect(sameOrigin(null, 'cross-site', 'sentralen.krto.no')).toBe(false);
		expect(sameOrigin('null', null, 'sentralen.krto.no')).toBe(false);
	});
});
