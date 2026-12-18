import { afterAll, afterEach, beforeEach, describe, expect, test } from 'vitest';
import { isPublicPath } from '../../src/hooks.server.ts';
import { closeDb, db } from '#lib/server/db.ts';
import { nokkelStatus } from '#lib/server/hemmelig.ts';
import {
	fjernFelt,
	kildeSide,
	lagreFelt,
	lesOppsett,
	oversikt,
	testKilde
} from '#lib/server/innstillinger.ts';
import {
	falskPostkassa,
	falskVarebok,
	POSTKASSA_NOKKEL,
	VAREBOK_NOKKEL,
	type FalskTjeneste
} from '#lib/server/kilder/falsk.ts';
import { lagKilder } from '#lib/server/kilder/oppsett.ts';
import { nattligBilde } from '#lib/server/lagerverdi.ts';
import { brukKilder, hentTavle } from '#lib/server/tavle.ts';
import { resetDb } from '../helpers.ts';

const KRYPTERINGSNOKKEL = Buffer.alloc(32, 7).toString('base64');

let varebok: FalskTjeneste;
let postkassa: FalskTjeneste;

beforeEach(async () => {
	await resetDb();
	process.env.CREDENTIAL_ENC_KEY = KRYPTERINGSNOKKEL;
	delete process.env.VAREBOK_API_KEY;
	delete process.env.POSTKASSA_API_KEY;
	brukKilder(undefined);
	varebok = falskVarebok();
	postkassa = falskPostkassa();
});
afterEach(() => {
	delete process.env.CREDENTIAL_ENC_KEY;
	delete process.env.VAREBOK_API_KEY;
	brukKilder(undefined);
});
afterAll(closeDb);

describe('AC-1: innstillingene krever innlogging', () => {
	test('AC-1: /innstillinger og undersidene er ikke åpne', () => {
		expect(isPublicPath('/innstillinger')).toBe(false);
		expect(isPublicPath('/innstillinger/varebok')).toBe(false);
		expect(isPublicPath('/innstillinger/konto')).toBe(false);
	});
});

describe('AC-2: adresse og nøkkel lagres ett felt om gangen, nøkkelen kryptert', () => {
	test('AC-2: nøkkelen lagres kryptert og kommer aldri tilbake til siden', async () => {
		expect(await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL)).toEqual({ ok: true });
		const [rad] = await db()`select url, nokkel_kryptert from kilde_innstillinger`;
		expect(rad.url).toBeNull();
		expect(Buffer.from(rad.nokkel_kryptert).toString('latin1')).not.toContain(VAREBOK_NOKKEL);

		const side = await kildeSide('varebok');
		expect(JSON.stringify(side)).not.toContain(VAREBOK_NOKKEL);
		const nokkel = side.felter.find((f) => f.felt === 'nokkel');
		expect(nokkel).toMatchObject({ hemmelig: true, satt: true, verdi: null });
	});

	test('AC-2: adressen lagres for seg, og standarden vises når den ikke er satt', async () => {
		let url = (await kildeSide('postkassa')).felter.find((f) => f.felt === 'url');
		expect(url).toMatchObject({ satt: false, verdi: 'https://postkassa.krto.no' });
		expect(await lagreFelt('postkassa', 'url', 'https://postkassa.example.com/')).toEqual({
			ok: true
		});
		url = (await kildeSide('postkassa')).felter.find((f) => f.felt === 'url');
		expect(url).toMatchObject({ satt: true, verdi: 'https://postkassa.example.com' });
	});

	test('AC-2: ugyldige verdier avvises med en beskjed', async () => {
		expect(await lagreFelt('varebok', 'url', 'http://varebok.example.com')).toHaveProperty('feil');
		expect(await lagreFelt('varebok', 'url', 'https://varebok.example.com/sti')).toHaveProperty(
			'feil'
		);
		expect(await lagreFelt('varebok', 'nokkel', 'feil nøkkel')).toHaveProperty('feil');
		expect(await lagreFelt('postkassa', 'nokkel', VAREBOK_NOKKEL)).toHaveProperty('feil');
		expect(await db()`select 1 from kilde_innstillinger`).toHaveLength(0);
	});

	test('AC-2: «Fjern» tar bort ett felt, og siste felt fjerner raden', async () => {
		await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
		await lagreFelt('varebok', 'url', 'https://varebok.example.com');
		await fjernFelt('varebok', 'nokkel');
		const side = await kildeSide('varebok');
		expect(side.felter.find((f) => f.felt === 'nokkel')?.satt).toBe(false);
		expect(side.felter.find((f) => f.felt === 'url')?.satt).toBe(true);
		await fjernFelt('varebok', 'url');
		expect(await db()`select 1 from kilde_innstillinger`).toHaveLength(0);
	});
});

describe('AC-3: tavla og bildet bruker den lagrede nøkkelen med en gang', () => {
	test('AC-3: en lagret nøkkel går foran Railway-variabelen, som ellers brukes', async () => {
		process.env.VAREBOK_API_KEY = 'rk_' + 'c'.repeat(64);
		expect((await lesOppsett()).varebok).toMatchObject({ fra: 'railway' });
		await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
		const o = await lesOppsett();
		expect(o.varebok).toMatchObject({ fra: 'innstillinger', nokkel: VAREBOK_NOKKEL });
		expect(o.postkassa).toMatchObject({ fra: null, nokkel: '' });
	});

	test('AC-3: tavla bytter fra dummy til Varebok uten ny oppstart', async () => {
		expect((await hentTavle()).fliser.utsolgt.dummy).toBe(true);
		await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
		expect((await hentTavle()).fliser.utsolgt.dummy).toBe(false);
	});

	test('AC-3: kildene og bildet sender den lagrede nøkkelen til den lagrede adressen', async () => {
		await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
		await lagreFelt('varebok', 'url', 'https://varebok.example.com');
		await lagreFelt('postkassa', 'nokkel', POSTKASSA_NOKKEL);
		brukKilder(
			lagKilder({ varebok: varebok.fetch, postkassa: postkassa.fetch }, await lesOppsett())
		);
		const t = await hentTavle();
		expect(t.fliser.lager.ok).toBe(true);
		expect(t.status?.postkassaUbesvart).toBe(7);
		expect(varebok.kall[0].url.startsWith('https://varebok.example.com/api/v1/')).toBe(true);

		await nattligBilde({ fetch: varebok.fetch });
		expect(await db()`select 1 from lagerverdi_bilder`).toHaveLength(1);
	});
});

describe('AC-4: test tilkoblingen', () => {
	test('AC-4: svarer kilden, sier testen det uten å vise tall', async () => {
		await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
		const svar = await testKilde('varebok', { fetch: varebok.fetch });
		expect(svar.ok).toBe(true);
		expect(svar.melding).not.toMatch(/440|512/);
	});

	test('AC-4: en avvist nøkkel og en manglende nøkkel gir hver sin beskjed', async () => {
		expect(await testKilde('postkassa', { fetch: postkassa.fetch })).toMatchObject({ ok: false });
		expect(postkassa.kall).toHaveLength(0);
		await lagreFelt('postkassa', 'nokkel', POSTKASSA_NOKKEL);
		postkassa.status = 401;
		const svar = await testKilde('postkassa', { fetch: postkassa.fetch });
		expect(svar.ok).toBe(false);
		expect(svar.melding).toContain('avviste nøkkelen');
		expect(svar.melding).not.toContain(POSTKASSA_NOKKEL);
	});
});

describe('AC-5: oversikten', () => {
	test('AC-5: én rad per kilde, krypteringsnøkkelen, det nattlige bildet og kontoen', async () => {
		await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
		await db()`insert into lagerverdi_bilder (dato, verdi_nok, produkter) values ('2026-12-17', 1, 1)`;
		const rader = await oversikt();
		expect(rader.map((r) => r.id)).toEqual([
			'varebok',
			'postkassa',
			'shopify',
			'broa',
			'kryptering',
			'bilde',
			'konto'
		]);
		const rad = (id: string) => rader.find((r) => r.id === id)!;
		expect(rad('varebok').tilstand).toBe('ok');
		expect(rad('postkassa').tilstand).toBe('av');
		expect(rad('kryptering').tilstand).toBe('ok');
		expect(rad('bilde').tekst).toContain('17.12.2026');
		expect(JSON.stringify(rader)).not.toContain(VAREBOK_NOKKEL);
	});
});

describe('AC-6: uten krypteringsnøkkel lagres ingenting', () => {
	test('AC-6: manglende og ugyldig nøkkel stopper lagringen med en beskjed', async () => {
		delete process.env.CREDENTIAL_ENC_KEY;
		expect(nokkelStatus()).toBe('mangler');
		const svar = await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
		expect(svar).toHaveProperty('feil');
		expect((svar as { feil: string }).feil).toContain('CREDENTIAL_ENC_KEY');
		expect(await lagreFelt('varebok', 'url', 'https://varebok.example.com')).toHaveProperty('feil');

		process.env.CREDENTIAL_ENC_KEY = 'for-kort';
		expect(nokkelStatus()).toBe('ugyldig');
		expect(await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL)).toHaveProperty('feil');
		expect(await db()`select 1 from kilde_innstillinger`).toHaveLength(0);
		expect((await oversikt()).find((r) => r.id === 'kryptering')?.tilstand).toBe('varsel');
	});
});
