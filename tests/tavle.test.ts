import { describe, expect, test } from 'vitest';
import { dummyKilder } from '#lib/server/kilder/dummy.ts';
import { brukKilder, hentTavle } from '#lib/server/tavle.ts';
import { dato, endring, FLISER, flytt, gyldigRekkefolge, kr } from '#lib/tavle.ts';

describe('formatering', () => {
	test('kroner med mellomrom som tusenskille', () => {
		expect(kr(30926)).toBe('30\u00a0926\u00a0kr');
		expect(kr(-1200.4)).toBe('−1\u00a0200\u00a0kr');
		expect(kr(0)).toBe('0\u00a0kr');
	});
	test('endring i prosent', () => {
		expect(endring(110, 100)).toBe('+10\u00a0%');
		expect(endring(90, 100)).toBe('−10\u00a0%');
		expect(endring(100, 100)).toBe('±0\u00a0%');
		expect(endring(5, 0)).toBe('–');
	});
	test('norsk dato', () => {
		expect(dato('2026-12-23')).toBe('23.12.2026');
	});
});

describe('rekkefølgen på flisene', () => {
	test('ugyldig lagret rekkefølge gir standarden', () => {
		expect(gyldigRekkefolge(null)).toEqual(FLISER);
		expect(gyldigRekkefolge(['utsolgt'])).toEqual(FLISER);
		expect(gyldigRekkefolge([...FLISER.slice(1), 'tull'])).toEqual(FLISER);
	});
	test('gyldig lagret rekkefølge beholdes', () => {
		const omvendt = [...FLISER].reverse();
		expect(gyldigRekkefolge(omvendt)).toEqual(omvendt);
	});
	test('flytt legger flisen der målet sto', () => {
		expect(flytt(['utsolgt', 'paavei', 'planlagt'] as never, 'planlagt', 'utsolgt')).toEqual([
			'planlagt',
			'utsolgt',
			'paavei'
		]);
		expect(flytt(['utsolgt', 'paavei'] as never, 'utsolgt', 'utsolgt')).toEqual([
			'utsolgt',
			'paavei'
		]);
	});
});

describe('hentTavle', () => {
	test('alle flisene har tall og er merket som dummy', async () => {
		brukKilder(dummyKilder());
		const tavle = await hentTavle(new Date('2026-12-17T08:00:00Z'));
		expect(tavle.dummy).toBe(true);
		for (const id of FLISER) {
			expect(tavle.fliser[id].ok).toBe(true);
			expect(tavle.fliser[id].dummy).toBe(true);
		}
		expect(tavle.status).not.toBeNull();
	});
	test('en kilde som feiler, gir en flis uten tall – resten står', async () => {
		const k = dummyKilder();
		k.shopify.salg = async () => {
			throw new Error('nede');
		};
		k.status.status = async () => {
			throw new Error('nede');
		};
		brukKilder(k);
		const tavle = await hentTavle();
		expect(tavle.fliser.salg.ok).toBe(false);
		expect(tavle.fliser.salg.kilde).toBe('Shopify');
		expect(tavle.fliser.kunder.ok).toBe(true);
		expect(tavle.status).toBeNull();
		brukKilder(dummyKilder());
	});
});
