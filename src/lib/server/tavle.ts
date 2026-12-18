import type { Flis, FlisData, FlisId, KildeNavn, Tavle } from '#lib/tavle.ts';
import { errorCode } from '@kreativtorke/common/logg';
import { lesOppsettMedStatus, oppsettVersjon } from './innstillinger.ts';
import { lagKilder } from './kilder/oppsett.ts';
import type { Kilder } from './kilder/types.ts';
import { log } from './log.ts';

/**
 * Kildene appen bruker, laget ved første visning fra innstillingene og miljøet (`oppsett.ts`), og på
 * nytt når innstillingene endres (`oppsettVersjon`).
 */
let kilder: Kilder | undefined;
let lagetVed = -1;

/** For testene. `undefined` lager kildene på nytt ved neste visning. Satte kilder står fast. */
export function brukKilder(k: Kilder | undefined) {
	kilder = k;
	lagetVed = k ? Infinity : -1;
}

/**
 * Henter alle flisene samtidig. En kilde som feiler, gir en flis uten tall i stedet for en feil
 * på hele tavla.
 */
export async function hentTavle(now = new Date()): Promise<Tavle> {
	const hentet = now.toISOString();
	if (!kilder || (lagetVed !== Infinity && lagetVed !== oppsettVersjon())) {
		const versjon = oppsettVersjon();
		const { oppsett, lest } = await lesOppsettMedStatus();
		kilder = lagKilder({}, oppsett);
		// Svarte ikke databasen, er dette bare reserven: prøv igjen ved neste visning.
		lagetVed = lest ? versjon : -1;
	}
	const { varebok, shopify, ikkeKoblet } = kilder;

	async function flis<K extends FlisId>(
		id: K,
		kilde: KildeNavn,
		hent: () => Promise<FlisData[K]>
	): Promise<Flis<K>> {
		const dummy = ikkeKoblet.includes(kilde);
		try {
			return { id, ok: true, data: await hent(), kilde, hentet, dummy };
		} catch (e) {
			log.warn(`[tavle] ${id} feilet (${errorCode(e)})`);
			return { id, ok: false, kilde, hentet, dummy };
		}
	}

	const [utsolgt, paavei, planlagt, lager, salg, kunder, angrerett, status] = await Promise.all([
		flis('utsolgt', 'Varebok', () => varebok.utsolgt()),
		flis('paavei', 'Varebok', () => varebok.paaVei()),
		flis('planlagt', 'Varebok', () => varebok.planlagt()),
		flis('lager', 'Varebok', () => varebok.lager()),
		flis('salg', 'Shopify', () => shopify.salg()),
		flis('kunder', 'Shopify', () => shopify.kunder()),
		flis('angrerett', 'Shopify', () => shopify.angrerett()),
		kilder.status.status().catch((e) => {
			log.warn(`[tavle] status feilet (${errorCode(e)})`);
			return null;
		})
	]);

	const fliser = { utsolgt, paavei, planlagt, salg, kunder, lager, angrerett };
	return {
		fliser,
		status,
		dummy: Object.values(fliser).some((f) => f.dummy),
		ikkeKoblet,
		hentet
	};
}
