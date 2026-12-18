import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { closeDb, db } from '#lib/server/db.ts';
import {
	falskPostkassa,
	falskVarebok,
	POSTKASSA_NOKKEL,
	VAREBOK_NOKKEL,
	type FalskTjeneste
} from '#lib/server/kilder/falsk.ts';
import { CACHE_MS, lagHenter } from '#lib/server/kilder/http.ts';
import { lagKilder } from '#lib/server/kilder/oppsett.ts';
import { hentBilder, lagerPerMaaned, nattligBilde } from '#lib/server/lagerverdi.ts';
import { brukKilder, hentTavle } from '#lib/server/tavle.ts';
import { resetDb } from '../helpers.ts';

let varebok: FalskTjeneste;
let postkassa: FalskTjeneste;

function medNokler(v = true, p = true) {
	if (v) process.env.VAREBOK_API_KEY = VAREBOK_NOKKEL;
	else delete process.env.VAREBOK_API_KEY;
	if (p) process.env.POSTKASSA_API_KEY = POSTKASSA_NOKKEL;
	else delete process.env.POSTKASSA_API_KEY;
	brukKilder(lagKilder({ varebok: varebok.fetch, postkassa: postkassa.fetch }));
}

beforeAll(resetDb);
beforeEach(() => {
	varebok = falskVarebok();
	postkassa = falskPostkassa();
});
afterEach(() => {
	delete process.env.VAREBOK_API_KEY;
	delete process.env.POSTKASSA_API_KEY;
	brukKilder(undefined);
	vi.restoreAllMocks();
});
afterAll(closeDb);

describe('AC-1: Varebok-flisene fra Vareboks /api/v1', () => {
	test('AC-1: utsolgt, på vei inn, planlagt og lagerverdi har tallene fra Varebok', async () => {
		medNokler();
		const t = await hentTavle();

		const u = t.fliser.utsolgt;
		expect(u.ok && u.dummy).toBe(false);
		if (!u.ok) throw new Error('utsolgt feilet');
		expect(u.kilde).toBe('Varebok');
		expect(u.data.antall).toBe(42);
		expect(u.data.varer).toEqual([
			{
				sku: 'KAB30',
				navn: 'Kabel 30 cm',
				merke: 'Kabelfabrikken',
				solgt3mnd: 9,
				dagerSidenInnkjop: 36,
				paaVei: true
			},
			{
				sku: 'MOD1',
				navn: 'Modul én',
				merke: 'Modulverket',
				solgt3mnd: 2,
				dagerSidenInnkjop: null,
				paaVei: false
			}
		]);

		const v = t.fliser.paavei;
		if (!v.ok) throw new Error('paavei feilet');
		expect(v.data).toEqual({
			sum: 30_926,
			iRute: true,
			ordrer: [
				{
					nummer: 'PO-2026-016',
					leverandor: 'Kabelfabrikken',
					linjer: 2,
					ventet: '2026-12-23',
					frakt: 'DHL · underveis'
				}
			]
		});

		const p = t.fliser.planlagt;
		if (!p.ok) throw new Error('planlagt feilet');
		expect(p.data).toEqual({
			sum: 47_788,
			fraktAvklart: false,
			utkast: [
				{ nummer: 'UTKAST-010', leverandor: 'Modulverket', maaned: 'januar 2027', sum: 35_047 },
				{ nummer: 'UTKAST-018', leverandor: 'Lydverket', maaned: 'februar 2027', sum: 12_741 }
			]
		});

		const l = t.fliser.lager;
		if (!l.ok) throw new Error('lager feilet');
		expect(l.data.verdi).toBe(440_000);
		expect(l.data.verdiForrigeMaaned).toBe(420_000);
		expect(l.data.perMaaned.at(-1)).toEqual({ maaned: 'des', verdi: 440_000 });

		const sti = (k: { url: string }) => new URL(k.url).pathname + new URL(k.url).search;
		expect(varebok.kall.map(sti)).toContain(
			'/api/v1/innkjopsordrer?status=utkast&planlagt=true&limit=200'
		);
	});

	test('AC-1: en ordre uten dato og uten sporing vises uten dato og som «ingen sporing»', async () => {
		const svar = varebok.svar['/api/v1/pa-vei-inn'] as { orders: Record<string, unknown>[] };
		svar.orders[0].expectedAt = null;
		svar.orders[0].tracking = null;
		svar.orders[0].status = 'UTEN_ETA';
		medNokler();
		const v = (await hentTavle()).fliser.paavei;
		if (!v.ok) throw new Error('paavei feilet');
		expect(v.data.ordrer[0].ventet).toBeNull();
		expect(v.data.ordrer[0].frakt).toBe('Ingen sporing');
	});
});

describe('AC-2: uten nøkkel er flisen dummy og merket', () => {
	test('AC-2: uten nøkler er alle flisene dummy, og banneret nevner alle kildene', async () => {
		medNokler(false, false);
		const t = await hentTavle();
		expect(t.dummy).toBe(true);
		expect(t.ikkeKoblet).toEqual(['Varebok', 'Shopify', 'Postkassa', 'Broa']);
		for (const flis of Object.values(t.fliser)) expect(flis.dummy).toBe(true);
		expect(varebok.kall).toHaveLength(0);
	});

	test('AC-2: med Varebok-nøkkelen er bare Shopify-flisene dummy', async () => {
		medNokler(true, false);
		const t = await hentTavle();
		expect(t.ikkeKoblet).toEqual(['Shopify', 'Postkassa', 'Broa']);
		expect(t.fliser.utsolgt.dummy).toBe(false);
		expect(t.fliser.lager.dummy).toBe(false);
		expect(t.fliser.salg.dummy).toBe(true);
		expect(t.fliser.angrerett.dummy).toBe(true);
	});
});

describe('AC-3: Postkassa i toppen', () => {
	test('AC-3: ubesvarte fra Postkassa og ordrene på vei inn fra Varebok', async () => {
		medNokler();
		const t = await hentTavle();
		expect(t.status).toEqual({ postkassaUbesvart: 7, varebokPaaVei: 1, broaIkkeBokfort: null });
		expect(postkassa.kall).toHaveLength(1);
	});

	test('AC-3: uten Postkassa-nøkkel vises ikke tallet', async () => {
		medNokler(true, false);
		const t = await hentTavle();
		expect(t.status?.postkassaUbesvart).toBeNull();
		expect(postkassa.kall).toHaveLength(0);
	});

	test('AC-3: Postkassa nede gir ingen tall der, resten av tavla står', async () => {
		postkassa.nede = true;
		medNokler();
		const t = await hentTavle();
		expect(t.status?.postkassaUbesvart).toBeNull();
		expect(t.status?.varebokPaaVei).toBe(1);
		expect(t.fliser.utsolgt.ok).toBe(true);
	});
});

describe('AC-4: svarene caches i 10 minutter', () => {
	test('AC-4: to visninger etter hverandre spør Varebok én gang per adresse', async () => {
		medNokler();
		await hentTavle();
		const forste = varebok.kall.length;
		await hentTavle();
		expect(varebok.kall).toHaveLength(forste);
		const stier = varebok.kall.map((k) => new URL(k.url).pathname);
		expect(new Set(stier).size).toBe(stier.length);
	});

	test('AC-4: etter 10 minutter spørres tjenesten igjen', async () => {
		let naa = 0;
		const hent = lagHenter({
			navn: 'Varebok',
			url: 'https://varebok.example.com',
			nokkel: VAREBOK_NOKKEL,
			fetch: varebok.fetch,
			klokke: () => naa
		});
		await hent('/api/v1/lagerverdi');
		naa = CACHE_MS - 1;
		await hent('/api/v1/lagerverdi');
		expect(varebok.kall).toHaveLength(1);
		naa = CACHE_MS;
		await hent('/api/v1/lagerverdi');
		expect(varebok.kall).toHaveLength(2);
	});

	test('AC-4: en feil caches ikke', async () => {
		const hent = lagHenter({
			navn: 'Varebok',
			url: 'https://varebok.example.com',
			nokkel: VAREBOK_NOKKEL,
			fetch: varebok.fetch
		});
		varebok.status = 503;
		await expect(hent('/api/v1/lagerverdi')).rejects.toMatchObject({ code: 'HTTP_503' });
		varebok.status = null;
		await expect(hent('/api/v1/lagerverdi')).resolves.toMatchObject({ lagerverdiNok: 440_000 });
		expect(varebok.kall).toHaveLength(2);
	});
});

describe('AC-5: nattlig bilde av lagerverdien', () => {
	test('AC-5: bildet lagrer dagens lagerverdi, én rad per dag', async () => {
		await resetDb();
		medNokler();
		await nattligBilde({ fetch: varebok.fetch });
		(varebok.svar['/api/v1/lagerverdi'] as { lagerverdiNok: number }).lagerverdiNok = 441_000;
		await nattligBilde({ fetch: varebok.fetch });
		const rader = await db()`select dato::text, verdi_nok, produkter from lagerverdi_bilder`;
		expect(rader).toEqual([{ dato: '2026-12-18', verdi_nok: 441_000, produkter: 512 }]);
		expect(await hentBilder('2026-01-01')).toEqual([{ dato: '2026-12-18', verdi: 441_000 }]);
	});

	test('AC-5: uten Varebok-nøkkel feiler bildet uten å skrive noe', async () => {
		await resetDb();
		medNokler(false, false);
		await expect(nattligBilde({ fetch: varebok.fetch })).rejects.toMatchObject({
			code: 'MANGLER_NOKKEL'
		});
		expect(await db()`select 1 from lagerverdi_bilder`).toHaveLength(0);
	});
});

describe('AC-6: lagergrafen bruker de nattlige bildene', () => {
	test('AC-6: et bilde går foran Vareboks historikk for samme dag', () => {
		const l = lagerPerMaaned(
			'2026-12-18',
			440_000,
			[
				{ dato: '2026-10-31', verdiNok: 410_000 },
				{ dato: '2026-11-30', verdiNok: 420_000 }
			],
			[{ dato: '2026-11-30', verdi: 425_000 }]
		);
		expect(l.verdi).toBe(440_000);
		expect(l.verdiForrigeMaaned).toBe(425_000);
		expect(l.perMaaned).toEqual([
			{ maaned: 'okt', verdi: 410_000 },
			{ maaned: 'nov', verdi: 425_000 },
			{ maaned: 'des', verdi: 440_000 }
		]);
	});

	test('AC-6: tolv måneder over årsskiftet, eldste først', () => {
		const historikk = [];
		for (let m = 0; m < 14; m++) {
			const slutt = new Date(Date.UTC(2025, 11 + m, 0)).toISOString().slice(0, 10);
			historikk.push({ dato: slutt, verdiNok: 1000 + m });
		}
		const l = lagerPerMaaned('2026-12-18', 2000, historikk, []);
		expect(l.perMaaned.map((m) => m.maaned)).toEqual([
			'jan',
			'feb',
			'mar',
			'apr',
			'mai',
			'jun',
			'jul',
			'aug',
			'sep',
			'okt',
			'nov',
			'des'
		]);
		expect(l.perMaaned[0].verdi).toBe(1002);
	});

	test('AC-6: tavla tar bildene fra databasen med', async () => {
		await resetDb();
		await db()`insert into lagerverdi_bilder (dato, verdi_nok, produkter) values ('2026-11-30', 425000, 500)`;
		medNokler();
		const l = (await hentTavle()).fliser.lager;
		if (!l.ok) throw new Error('lager feilet');
		expect(l.data.verdiForrigeMaaned).toBe(425_000);
	});
});

describe('AC-7: nøklene holdes hemmelige', () => {
	test('AC-7: nøkkelen står bare i Authorization, aldri i adressen', async () => {
		medNokler();
		await hentTavle();
		expect(varebok.kall.length).toBeGreaterThan(0);
		for (const k of [...varebok.kall, ...postkassa.kall]) {
			expect(k.url).not.toContain(VAREBOK_NOKKEL);
			expect(k.url).not.toContain(POSTKASSA_NOKKEL);
		}
		expect(varebok.kall[0].headers.authorization).toBe(`Bearer ${VAREBOK_NOKKEL}`);
		expect(postkassa.kall[0].headers.authorization).toBe(`Bearer ${POSTKASSA_NOKKEL}`);
	});

	test('AC-7: en avvist nøkkel gir en feil og en logglinje uten nøkkelen', async () => {
		const linjer: string[] = [];
		for (const m of ['log', 'info', 'warn', 'error'] as const)
			vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void linjer.push(a.join(' ')));
		varebok.status = 401;
		medNokler();
		const t = await hentTavle();
		expect(t.fliser.utsolgt.ok).toBe(false);
		expect(linjer.join('\n')).toContain('HTTP_401');
		expect(linjer.join('\n')).not.toContain(VAREBOK_NOKKEL);

		const hent = lagHenter({
			navn: 'Varebok',
			url: 'https://varebok.example.com',
			nokkel: VAREBOK_NOKKEL,
			fetch: varebok.fetch
		});
		const feil = await hent('/api/v1/lagerverdi').catch((e: Error) => e);
		expect(String(feil)).not.toContain(VAREBOK_NOKKEL);
	});
});

describe('AC-8: ingen test går mot nettet', () => {
	test('AC-8: uten falsk tjeneste nekter klienten å kalle nettet', async () => {
		const ekte = vi.spyOn(globalThis, 'fetch');
		const hent = lagHenter({
			navn: 'Varebok',
			url: 'https://varebok.example.com',
			nokkel: VAREBOK_NOKKEL
		});
		await expect(hent('/api/v1/lagerverdi')).rejects.toMatchObject({ code: 'NETT_STENGT' });
		expect(ekte).not.toHaveBeenCalled();
	});

	test('AC-8: kildene uten falsk tjeneste nekter også', async () => {
		const ekte = vi.spyOn(globalThis, 'fetch');
		process.env.VAREBOK_API_KEY = VAREBOK_NOKKEL;
		brukKilder(lagKilder());
		const t = await hentTavle();
		expect(t.fliser.utsolgt.ok).toBe(false);
		expect(ekte).not.toHaveBeenCalled();
	});
});
