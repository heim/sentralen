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

describe('planlagte innkjøp', () => {
	test('alle sidene hentes før lista og fraktstatusen regnes ut', async () => {
		const { varebokKilde } = await import('#lib/server/kilder/varebok.ts');
		const varebok = falskVarebok();
		const side = (nr: string, uavklart: string[], nextOffset: number | null) => ({
			nextOffset,
			totals: { payableNok: 300 },
			purchaseOrders: [
				{
					nr,
					distributor: 'Lydverket',
					expectedPaymentMonth: null,
					payableNok: 150,
					unclarified: uavklart
				}
			]
		});
		const kall: string[] = [];
		const hent = lagHenter({
			navn: 'Varebok',
			url: 'https://varebok.example.com',
			nokkel: VAREBOK_NOKKEL,
			fetch: async (url, init) => {
				kall.push(new URL(url).search);
				const offset = new URL(url).searchParams.get('offset');
				varebok.svar['/api/v1/innkjopsordrer'] = offset
					? side('UTKAST-2', ['freight'], null)
					: side('UTKAST-1', [], 1);
				return varebok.fetch(url, init);
			}
		});
		const p = await varebokKilde(hent, async () => []).planlagt();
		expect(p.utkast.map((u) => u.nummer)).toEqual(['UTKAST-1', 'UTKAST-2']);
		expect(p.fraktAvklart).toBe(false);
		expect(p.sum).toBe(300);
		expect(kall).toEqual([
			'?status=utkast&planlagt=true&limit=200',
			'?status=utkast&planlagt=true&limit=200&offset=1'
		]);
	});
});
