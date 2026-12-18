import { describe, expect, test } from 'vitest';
import { falskPostkassa, falskVarebok, VAREBOK_NOKKEL } from '#lib/server/kilder/falsk.ts';
import { lagHenter } from '#lib/server/kilder/http.ts';
import { postkassaKilde } from '#lib/server/kilder/postkassa.ts';
import { lagerPerMaaned } from '#lib/server/lagerverdi.ts';

describe('henteren', () => {
	test('nøkkelen sendes aldri over http, bortsett fra til maskinen selv', async () => {
		const varebok = falskVarebok();
		const hent = (url: string) =>
			lagHenter({ navn: 'Varebok', url, nokkel: VAREBOK_NOKKEL, fetch: varebok.fetch })(
				'/api/v1/lagerverdi'
			);
		await expect(hent('http://varebok.example.com')).rejects.toMatchObject({
			code: 'IKKE_HTTPS'
		});
		expect(varebok.kall).toHaveLength(0);
		await expect(hent('http://localhost:4101')).resolves.toBeTruthy();
		await expect(hent('https://varebok.example.com')).resolves.toBeTruthy();
	});

	test('et svar med ukjent form caches ikke', async () => {
		const postkassa = falskPostkassa();
		const riktig = postkassa.svar['/api/v1/status'];
		postkassa.svar['/api/v1/status'] = {};
		const kilde = postkassaKilde(
			lagHenter({
				navn: 'Postkassa',
				url: 'https://postkassa.example.com',
				nokkel: 'pk_api_' + 'b'.repeat(40),
				fetch: postkassa.fetch
			})
		);
		await expect(kilde.ubesvarte()).rejects.toMatchObject({ code: 'UGYLDIG_SVAR' });
		postkassa.svar['/api/v1/status'] = riktig;
		await expect(kilde.ubesvarte()).resolves.toBe(7);
		expect(postkassa.kall).toHaveLength(2);
	});
});

describe('lagerverdien per måned', () => {
	test('uten tall for forrige måned er det ingen sammenligning', () => {
		const l = lagerPerMaaned('2026-12-18', 440_000, [], []);
		expect(l.verdiForrigeMaaned).toBeNull();
		expect(l.perMaaned).toEqual([{ maaned: 'des', verdi: 440_000 }]);
	});
});
