import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { allowAttempt, ownerId, passkeyCount, setupAllowed } from '#lib/server/auth.ts';
import { closeDb, db } from '#lib/server/db.ts';
import { resetDb } from './helpers.ts';

const TOKEN = 'en-lang-engangsnokkel-for-test-1234';

beforeEach(async () => {
	await resetDb();
	process.env.SENTRALEN_SETUP_TOKEN = TOKEN;
});

afterAll(async () => {
	await closeDb();
});

describe('engangsnøkkelen', () => {
	test('virker med riktig nøkkel når ingen passkey finnes', async () => {
		expect(await setupAllowed(TOKEN)).toBe(true);
	});

	test('virker ikke med feil, tom eller manglende nøkkel', async () => {
		expect(await setupAllowed('feil')).toBe(false);
		expect(await setupAllowed('')).toBe(false);
		expect(await setupAllowed(undefined)).toBe(false);
		process.env.SENTRALEN_SETUP_TOKEN = '';
		expect(await setupAllowed('')).toBe(false);
	});

	test('virker ikke når en passkey finnes', async () => {
		const id = await ownerId();
		await db()`insert into passkeys (id, user_id, public_key, device_type, backed_up, name)
			values ('abc', ${id}, '\\x00', 'singleDevice', false, 'test')`;
		expect(await passkeyCount()).toBe(1);
		expect(await setupAllowed(TOKEN)).toBe(false);
	});
});

describe('eieren', () => {
	test('det finnes bare én bruker, og e-posten følger miljøet', async () => {
		const a = await ownerId();
		process.env.SENTRALEN_OWNER_EMAIL = 'ny@example.com';
		const b = await ownerId();
		expect(b).toBe(a);
		const rows = await db()`select email from users`;
		expect(rows.map((r) => r.email)).toEqual(['ny@example.com']);
		process.env.SENTRALEN_OWNER_EMAIL = 'eier@example.com';
	});
});

describe('grensen på innloggingsforsøk', () => {
	test('20 forsøk per minutt per adresse', () => {
		const now = 1_000_000;
		for (let i = 0; i < 20; i++) expect(allowAttempt('10.0.0.1', now)).toBe(true);
		expect(allowAttempt('10.0.0.1', now)).toBe(false);
		expect(allowAttempt('10.0.0.2', now)).toBe(true);
		expect(allowAttempt('10.0.0.1', now + 61_000)).toBe(true);
	});
});
