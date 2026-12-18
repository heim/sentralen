import { error, fail } from '@sveltejs/kit';
import { nokkelStatus } from '#lib/server/hemmelig.ts';
import {
	erFelt,
	erKilde,
	fjernFelt,
	kildeSide,
	lagreFelt,
	testKilde
} from '#lib/server/innstillinger.ts';
import type { Actions, PageServerLoad } from './$types';

/**
 * Én kilde (Varebok eller Postkassa): adressen og nøkkelen, ett felt om gangen, og «Test
 * tilkoblingen». Siden får aldri nøkkelen, bare om den er satt.
 */
export const load: PageServerLoad = async ({ params }) => {
	if (!erKilde(params.kilde)) error(404, 'Finnes ikke');
	return { side: await kildeSide(params.kilde), nokkel: nokkelStatus() };
};

function kilde(params: { kilde: string }) {
	if (!erKilde(params.kilde)) error(404, 'Finnes ikke');
	return params.kilde;
}

export const actions: Actions = {
	lagre: async ({ params, request }) => {
		const k = kilde(params);
		const f = await request.formData();
		const felt = f.get('felt');
		if (!erFelt(felt)) return fail(400, { handling: 'lagre', feil: 'Ukjent felt.' });
		const svar = await lagreFelt(k, felt, f.get('verdi'));
		return 'feil' in svar
			? fail(400, { handling: 'lagre', felt, feil: svar.feil })
			: { handling: 'lagre', felt, ok: true };
	},
	fjern: async ({ params, request }) => {
		const k = kilde(params);
		const felt = (await request.formData()).get('felt');
		if (!erFelt(felt)) return fail(400, { handling: 'fjern', feil: 'Ukjent felt.' });
		await fjernFelt(k, felt);
		return { handling: 'fjern', felt, ok: true };
	},
	test: async ({ params }) => {
		const svar = await testKilde(kilde(params));
		return { handling: 'test', ...svar };
	}
};
