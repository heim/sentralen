import type { Flis, FlisData, FlisId, KildeNavn, Tavle } from '#lib/tavle.ts';
import { errorCode } from '@kreativtorke/common/logg';
import { dummyKilder } from './kilder/dummy.ts';
import type { Kilder } from './kilder/types.ts';
import { log } from './log.ts';

/** Kildene appen bruker. I 0.5 bare dummy; de ekte klientene settes inn her. */
let kilder: Kilder = dummyKilder();

/** For testene. */
export function brukKilder(k: Kilder) {
	kilder = k;
}

/**
 * Henter alle flisene samtidig. En kilde som feiler, gir en flis uten tall i stedet for en feil
 * på hele tavla.
 */
export async function hentTavle(now = new Date()): Promise<Tavle> {
	const hentet = now.toISOString();
	const { varebok, shopify, dummy } = kilder;

	async function flis<K extends FlisId>(
		id: K,
		kilde: KildeNavn,
		hent: () => Promise<FlisData[K]>
	): Promise<Flis<K>> {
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

	return {
		fliser: { utsolgt, paavei, planlagt, salg, kunder, lager, angrerett },
		status,
		dummy,
		hentet
	};
}
