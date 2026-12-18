import type { Fetch } from './http.ts';

/**
 * Falske tjenester for testene (K12): Varebok og Postkassa i samme prosess, som en `fetch` klientene
 * får i stedet for nettet. Svarene har formen fra de ekte API-ene (Varebok /api/v1, Postkassa
 * /api/v1/status), med oppdiktede varer. Hvert kall telles i `kall`, med stien og headerne.
 */
export interface FalskTjeneste {
	fetch: Fetch;
	/** Kallene som er gjort, eldste først. */
	kall: { url: string; headers: Record<string, string> }[];
	/** Svar per sti (uten query-streng). Kan endres i en test. */
	svar: Record<string, unknown>;
	/** Når true svarer tjenesten ikke (som et nettverksbrudd). */
	nede: boolean;
	/** Når satt svarer tjenesten med denne statusen på alt. */
	status: number | null;
}

export function falskTjeneste(nokkel: string, svar: Record<string, unknown>): FalskTjeneste {
	const t: FalskTjeneste = {
		kall: [],
		svar,
		nede: false,
		status: null,
		async fetch(url, init) {
			const headers = Object.fromEntries(new Headers(init.headers).entries());
			t.kall.push({ url, headers });
			if (t.nede) throw new TypeError('fetch failed');
			if (t.status) return json({ error: 'Feil i den falske tjenesten.' }, t.status);
			if (headers.authorization !== `Bearer ${nokkel}`)
				return json({ error: 'Ugyldig eller manglende API-nøkkel.' }, 401);
			const sti = new URL(url).pathname;
			if (!(sti in t.svar)) return json({ error: 'Finnes ikke.' }, 404);
			return json(t.svar[sti]);
		}
	};
	return t;
}

function json(data: unknown, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

export const VAREBOK_NOKKEL = 'rk_' + 'a'.repeat(64);
export const POSTKASSA_NOKKEL = 'pk_api_' + 'b'.repeat(40);

/** Varebok med to utsolgte varer, én ordre på vei inn, to planlagte utkast og lagerverdien. */
export function falskVarebok(): FalskTjeneste {
	return falskTjeneste(VAREBOK_NOKKEL, {
		'/api/v1/utsolgt-og-selger': {
			months: 3,
			count: 42,
			products: [
				{
					sku: 'KAB30',
					name: 'Kabel 30 cm',
					path: 'Kabelfabrikken / Kabler',
					distributor: 'Kabelfabrikken',
					sold: 9,
					daysSinceLastPurchase: 36,
					unitsPerDay: 1.5
				},
				{
					sku: 'MOD1',
					name: 'Modul én',
					path: 'Modulverket / Moduler',
					distributor: 'Modulverket',
					sold: 2,
					daysSinceLastPurchase: null,
					unitsPerDay: null
				}
			]
		},
		'/api/v1/pa-vei-inn': {
			summary: { orders: 1, lines: 2, valueNok: 30_926, late: 0, drift: 0, perSupplier: [] },
			orders: [
				{
					nr: 'PO-2026-016',
					supplier: 'Kabelfabrikken',
					currency: 'EUR',
					orderedAt: '10.11.2026',
					expectedAt: '23.12.2026',
					expectedRange: null,
					status: 'I_RUTE',
					lateDays: null,
					tracking: { status: 'Underveis', carrier: 'DHL', number: '1', url: null },
					valueNok: 30_926,
					lines: [
						{ sku: 'KAB30', qty: 10, isDemo: false },
						{ sku: 'ANNEN', qty: 2, isDemo: false }
					]
				}
			]
		},
		'/api/v1/innkjopsordrer': {
			count: 2,
			returned: 2,
			offset: 0,
			nextOffset: null,
			totals: { payableNok: 47_788 },
			purchaseOrders: [
				{
					nr: 'UTKAST-018',
					status: 'UTKAST',
					distributor: 'Lydverket',
					expectedPaymentMonth: '2027-02',
					payableNok: 12_741,
					unclarified: ['freight', 'customs']
				},
				{
					nr: 'UTKAST-010',
					status: 'UTKAST',
					distributor: 'Modulverket',
					expectedPaymentMonth: '2027-01',
					payableNok: 35_047,
					unclarified: []
				}
			]
		},
		'/api/v1/lagerverdi': { dato: '2026-12-18', lagerverdiNok: 440_000, produkter: 512 },
		'/api/v1/lagerverdi/historikk': {
			fra: '2025-11-14',
			til: '2026-12-18',
			dager: [
				{ dato: '2026-01-31', verdiNok: 400_000 },
				{ dato: '2026-10-31', verdiNok: 410_000 },
				{ dato: '2026-11-30', verdiNok: 420_000 },
				{ dato: '2026-12-18', verdiNok: 440_000 }
			]
		}
	});
}

/** Postkassa med sju ubesvarte kundesamtaler. */
export function falskPostkassa(): FalskTjeneste {
	return falskTjeneste(POSTKASSA_NOKKEL, {
		'/api/v1/status': {
			ubesvarte: 7,
			ubesvarteLeverandorer: 1,
			venterPaLeverandor: 2,
			forfalteOppfolginger: 0,
			tidspunkt: '2026-12-18T06:00:00.000Z'
		}
	});
}
