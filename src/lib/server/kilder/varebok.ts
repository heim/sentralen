import type { Lager, PaaVei, Planlagt, Utsolgt } from '#lib/tavle.ts';
import { errorCode } from '@kreativtorke/common/logg';
import { dagerFor, lagerPerMaaned, lesLagerverdi, type Bilde } from '../lagerverdi.ts';
import { log } from '../log.ts';
import type { Henter } from './http.ts';
import type { Varebok } from './types.ts';

/**
 * Varebok-flisene fra Vareboks lese-API (`/api/v1`, nøkkel fra varebok.no/innstillinger). Svarene
 * er det MCP-verktøyene gir, uten kostpris per vare. Navn på varer og leverandører er tekst fra
 * andre: tavla viser dem bare som tekst.
 */

const UTSOLGT_RADER = 6;
/** Høyst så mange sider à 200 planlagte utkast. */
const MAKS_SIDER = 10;
/** Dager historikk: nok til utgangen av måneden for tolv måneder siden. */
const HISTORIKK_DAGER = 400;

interface UtsolgtSvar {
	count: number;
	products: {
		sku: string;
		name?: string | null;
		distributor?: string | null;
		sold: number;
		daysSinceLastPurchase: number | null;
	}[];
}

interface PaaVeiSvar {
	summary: { orders: number; valueNok: number; late: number };
	orders: {
		nr: string;
		supplier?: string | null;
		expectedAt: string | null;
		expectedRange: [string, string] | null;
		tracking: { status?: string | null; carrier?: string | null } | null;
		lines: { sku: string; qty: number }[];
	}[];
}

interface OrdrerSvar {
	nextOffset?: number | null;
	totals: { payableNok: number };
	purchaseOrders: {
		nr: string;
		distributor?: string | null;
		expectedPaymentMonth: string | null;
		payableNok: number;
		unclarified: string[];
	}[];
}

interface HistorikkSvar {
	dager: { dato: string; verdiNok: number }[];
}

export interface VarebokKilde extends Varebok {
	/** Antall bestilte ordrer på vei inn, til toppen av tavla. */
	antallPaaVei(): Promise<number>;
}

export function varebokKilde(
	hent: Henter,
	bilder: (fra: string) => Promise<Bilde[]>
): VarebokKilde {
	async function paaVeiSvar() {
		return hent<PaaVeiSvar>(
			'/api/v1/pa-vei-inn',
			(s) =>
				s.summary &&
				typeof s.summary.valueNok === 'number' &&
				Array.isArray(s.orders) &&
				s.orders.every((o) => typeof o.nr === 'string' && Array.isArray(o.lines))
		);
	}

	return {
		async utsolgt(): Promise<Utsolgt> {
			const [s, paaVei] = await Promise.all([
				hent<UtsolgtSvar>(
					`/api/v1/utsolgt-og-selger?maaneder=3&limit=${UTSOLGT_RADER}`,
					(s) => typeof s.count === 'number' && Array.isArray(s.products)
				),
				// Uten «på vei inn» står lista likevel, bare uten merket.
				paaVeiSvar().catch(() => null)
			]);
			const kommer = new Set(
				paaVei?.orders.flatMap((o) => o.lines.filter((l) => l.qty > 0).map((l) => l.sku)) ?? []
			);
			return {
				antall: s.count,
				varer: s.products.slice(0, UTSOLGT_RADER).map((p) => ({
					sku: p.sku,
					navn: p.name ?? p.sku,
					merke: p.distributor ?? '',
					solgt3mnd: p.sold,
					dagerSidenInnkjop: p.daysSinceLastPurchase ?? null,
					paaVei: kommer.has(p.sku)
				}))
			};
		},

		async paaVei(): Promise<PaaVei> {
			const s = await paaVeiSvar();
			return {
				sum: Math.round(s.summary.valueNok),
				iRute: s.summary.late === 0,
				ordrer: s.orders.map((o) => ({
					nummer: o.nr,
					leverandor: o.supplier ?? '',
					linjer: o.lines.length,
					ventet: fraNorskDato(o.expectedAt ?? o.expectedRange?.[1] ?? null),
					frakt: frakt(o.tracking)
				}))
			};
		},

		async antallPaaVei() {
			return (await paaVeiSvar()).summary.orders;
		},

		async planlagt(): Promise<Planlagt> {
			// Alle sidene: summen står i `totals`, men lista og fraktstatusen trenger hver ordre.
			const sider: OrdrerSvar[] = [];
			let offset: number | null = 0;
			while (offset !== null && sider.length < MAKS_SIDER) {
				const side: OrdrerSvar = await hent<OrdrerSvar>(
					`/api/v1/innkjopsordrer?status=utkast&planlagt=true&limit=200${offset ? `&offset=${offset}` : ''}`,
					(s) => s.totals && Array.isArray(s.purchaseOrders)
				);
				sider.push(side);
				offset = typeof side.nextOffset === 'number' ? side.nextOffset : null;
			}
			const s = sider[0];
			const utkast = sider
				.flatMap((side) => side.purchaseOrders)
				.sort((a, b) =>
					(a.expectedPaymentMonth ?? '9999').localeCompare(b.expectedPaymentMonth ?? '9999')
				);
			return {
				sum: Math.round(s.totals.payableNok),
				fraktAvklart: utkast.every((o) => !o.unclarified?.length),
				utkast: utkast.map((o) => ({
					nummer: o.nr,
					leverandor: o.distributor ?? '',
					maaned: maanedTekst(o.expectedPaymentMonth),
					sum: Math.round(o.payableNok)
				}))
			};
		},

		async lager(): Promise<Lager> {
			const [idag, historikk] = await Promise.all([
				lesLagerverdi(hent),
				hent<HistorikkSvar>(`/api/v1/lagerverdi/historikk?dager=${HISTORIKK_DAGER}`, (s) =>
					Array.isArray(s.dager)
				)
			]);
			const tatt = await bilder(dagerFor(idag.dato, HISTORIKK_DAGER)).catch((e) => {
				log.warn(`[tavle] de nattlige bildene kunne ikke leses (${errorCode(e)})`);
				return [];
			});
			return lagerPerMaaned(idag.dato, idag.lagerverdiNok, historikk.dager, tatt);
		}
	};
}

const MAANEDSNAVN = [
	'januar',
	'februar',
	'mars',
	'april',
	'mai',
	'juni',
	'juli',
	'august',
	'september',
	'oktober',
	'november',
	'desember'
];

/** «2027-01» til «januar 2027»; uten måned «udatert». */
export function maanedTekst(maaned: string | null): string {
	const m = maaned?.match(/^(\d{4})-(\d{2})$/);
	if (!m) return 'udatert';
	return `${MAANEDSNAVN[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

/** «23.12.2026» til «2026-12-23». Alt annet blir null. */
export function fraNorskDato(d: string | null): string | null {
	const m = d?.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
	return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

function frakt(t: PaaVeiSvar['orders'][number]['tracking']): string {
	if (!t) return 'Ingen sporing';
	const deler = [t.carrier, t.status?.toLowerCase()].filter(Boolean);
	return deler.length ? deler.join(' · ') : 'Ingen sporing';
}
