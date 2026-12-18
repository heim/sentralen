import { afterAll, afterEach, beforeEach, expect, test } from 'vitest';
import { closeDb, db } from '#lib/server/db.ts';
import { configProblems } from '#lib/server/config.ts';
import { kildeSide, lagreFelt, lesOppsett, tolkFelt } from '#lib/server/innstillinger.ts';
import { VAREBOK_NOKKEL } from '#lib/server/kilder/falsk.ts';
import { brukKilder, hentTavle } from '#lib/server/tavle.ts';
import { resetDb } from './helpers.ts';

const nokkel = (fyll: number) => Buffer.alloc(32, fyll).toString('base64');

beforeEach(async () => {
	await resetDb();
	process.env.CREDENTIAL_ENC_KEY = nokkel(7);
	delete process.env.VAREBOK_API_KEY;
	brukKilder(undefined);
});
afterEach(() => {
	delete process.env.CREDENTIAL_ENC_KEY;
	brukKilder(undefined);
});
afterAll(closeDb);

test('en nøkkel som ikke kan leses, står som lagret, så den kan fjernes', async () => {
	await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
	process.env.CREDENTIAL_ENC_KEY = nokkel(8);
	const side = await kildeSide('varebok');
	expect(side.ulesbar).toBe(true);
	expect(side.klar).toBe(false);
	expect(side.felter.find((f) => f.felt === 'nokkel')?.satt).toBe(true);
});

test('adressen lagres med små bokstaver, så klienten godtar den', async () => {
	expect(tolkFelt('varebok', 'url', 'HTTPS://Varebok.Example.com/')).toEqual({
		verdi: 'https://varebok.example.com'
	});
	for (const ugyldig of ['https://varebok.example.com:99999', 'https://999.999.999.999'])
		expect(tolkFelt('varebok', 'url', ugyldig)).toHaveProperty('feil');
	await lagreFelt('varebok', 'url', 'HTTPS://Varebok.Example.com');
	expect((await lesOppsett()).varebok.url).toBe('https://varebok.example.com');
});

test('svarer ikke databasen, prøver tavla innstillingene igjen ved neste visning', async () => {
	await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL);
	await db()`alter table kilde_innstillinger rename to kilde_innstillinger_borte`;
	try {
		expect((await hentTavle()).fliser.utsolgt.dummy).toBe(true);
	} finally {
		await db()`alter table kilde_innstillinger_borte rename to kilde_innstillinger`;
	}
	expect((await hentTavle()).fliser.utsolgt.dummy).toBe(false);
});

test('en ugyldig krypteringsnøkkel stopper ikke oppstarten, bare lagringen', async () => {
	process.env.CREDENTIAL_ENC_KEY = 'for-kort';
	expect(configProblems().join()).not.toContain('CREDENTIAL_ENC_KEY');
	expect(await lagreFelt('varebok', 'nokkel', VAREBOK_NOKKEL)).toHaveProperty('feil');
});
