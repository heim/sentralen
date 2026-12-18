import type { KildeNavn } from '#lib/tavle.ts';
import { errorCode } from '@kreativtorke/common/logg';
import { config } from '../config.ts';
import type { Oppsett } from '../innstillinger.ts';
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
 * og Broa er dummy til de har sine lese-API-er. `oppsett` er adressene og nøklene fra innstillingene
 * (`lesOppsett`); uten det brukes miljøet. `fetch` er for testene (de falske tjenestene).
 */
export function lagKilder(
	fetch: { varebok?: Fetch; postkassa?: Fetch } = {},
	oppsett?: Oppsett
): Kilder {
	const v = oppsett?.varebok ?? { url: config.varebokUrl, nokkel: config.varebokApiKey };
	const p = oppsett?.postkassa ?? { url: config.postkassaUrl, nokkel: config.postkassaApiKey };
	const dummy = dummyKilder();
	const ikkeKoblet = new Set<KildeNavn>(['Shopify', 'Broa']);

	const varebok = v.nokkel
		? varebokKilde(
				lagHenter({
					navn: 'Varebok',
					url: v.url,
					nokkel: v.nokkel,
					fetch: fetch.varebok
				}),
				hentBilder
			)
		: null;
	if (!varebok) ikkeKoblet.add('Varebok');

	const postkassa = p.nokkel
		? postkassaKilde(
				lagHenter({
					navn: 'Postkassa',
					url: p.url,
					nokkel: p.nokkel,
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
