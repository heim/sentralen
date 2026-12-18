import type { KildeNavn } from '#lib/tavle.ts';
import { errorCode } from '@kreativtorke/common/logg';
import { config } from '../config.ts';
import { hentBilder } from '../lagerverdi.ts';
import { log } from '../log.ts';
import { dummyKilder } from './dummy.ts';
import { lagHenter, type Fetch } from './http.ts';
import { postkassaKilde } from './postkassa.ts';
import type { Kilder } from './types.ts';
import { varebokKilde } from './varebok.ts';

const REKKEFOLGE: KildeNavn[] = ['Varebok', 'Shopify', 'Postkassa', 'Broa'];

/**
 * Kildene tavla bruker: en ekte klient der nøkkelen er satt, ellers dummy-dataene, merket. Shopify
 * og Broa er dummy til de har sine lese-API-er. `fetch` er for testene (de falske tjenestene).
 */
export function lagKilder(fetch: { varebok?: Fetch; postkassa?: Fetch } = {}): Kilder {
	const dummy = dummyKilder();
	const ikkeKoblet = new Set<KildeNavn>(['Shopify', 'Broa']);

	const varebok = config.varebokApiKey
		? varebokKilde(
				lagHenter({
					navn: 'Varebok',
					url: config.varebokUrl,
					nokkel: config.varebokApiKey,
					fetch: fetch.varebok
				}),
				hentBilder
			)
		: null;
	if (!varebok) ikkeKoblet.add('Varebok');

	const postkassa = config.postkassaApiKey
		? postkassaKilde(
				lagHenter({
					navn: 'Postkassa',
					url: config.postkassaUrl,
					nokkel: config.postkassaApiKey,
					fetch: fetch.postkassa
				})
			)
		: null;
	if (!postkassa) ikkeKoblet.add('Postkassa');

	/** Et tall i toppen, eller null når kilden ikke er koblet til eller ikke svarte. */
	async function tall(navn: string, hent: (() => Promise<number>) | undefined) {
		if (!hent) return null;
		try {
			return await hent();
		} catch (e) {
			log.warn(`[tavle] ${navn} i toppen feilet (${errorCode(e)})`);
			return null;
		}
	}

	return {
		varebok: varebok ?? dummy.varebok,
		shopify: dummy.shopify,
		status: {
			async status() {
				const [postkassaUbesvart, varebokPaaVei] = await Promise.all([
					tall('Postkassa', postkassa?.ubesvarte),
					tall('Varebok', varebok?.antallPaaVei)
				]);
				return { postkassaUbesvart, varebokPaaVei, broaIkkeBokfort: null };
			}
		},
		ikkeKoblet: REKKEFOLGE.filter((k) => ikkeKoblet.has(k))
	};
}
