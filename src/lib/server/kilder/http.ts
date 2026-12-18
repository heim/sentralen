/**
 * Henting fra de andre appene (Varebok og Postkassa): GET med nøkkelen i Authorization: Bearer
 * (aldri i adressen, K6), JSON tilbake, og en cache på 10 minutter per adresse så tavla ikke spør
 * tjenestene ved hver visning. Samtidige kall til samme adresse deler ett svar. En feil caches ikke.
 */

/** Feil fra en kilde. Bare en fast kode og en kort tekst; aldri nøkkelen eller svaret. */
export class KildeFeil extends Error {
	readonly code: string;
	constructor(code: string, melding: string) {
		super(melding);
		this.name = 'KildeFeil';
		this.code = code;
	}
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Hvor lenge et svar gjelder. */
export const CACHE_MS = 10 * 60 * 1000;
const TIDSAVBRUDD_MS = 10_000;

/** Nettet. Under vitest nekter det, så ingen test går mot en ekte tjeneste (K12). */
export const nettet: Fetch = (url, init) => {
	if (process.env.VITEST)
		return Promise.reject(new KildeFeil('NETT_STENGT', 'Testene går aldri mot nettet.'));
	return fetch(url, { ...init, signal: AbortSignal.timeout(TIDSAVBRUDD_MS), redirect: 'error' });
};

/** Henter JSON fra en sti hos kilden, f.eks. `/api/v1/lagerverdi`. */
export type Henter = <T = unknown>(sti: string) => Promise<T>;

export interface HenterValg {
	/** Kildens navn i feilmeldingene. */
	navn: string;
	/** Adressen uten sti, f.eks. `https://varebok.no`. */
	url: string;
	nokkel: string;
	fetch?: Fetch;
	ttlMs?: number;
	/** For testene. */
	klokke?: () => number;
}

export function lagHenter(valg: HenterValg): Henter {
	const { navn, nokkel, fetch: f = nettet, ttlMs = CACHE_MS, klokke = Date.now } = valg;
	const url = valg.url.replace(/\/+$/, '');
	const cache = new Map<string, { utloper: number; svar: Promise<unknown> }>();

	async function hentEn(sti: string): Promise<unknown> {
		let res: Response;
		try {
			res = await f(url + sti, {
				headers: { authorization: `Bearer ${nokkel}`, accept: 'application/json' }
			});
		} catch (e) {
			if (e instanceof KildeFeil) throw e;
			const tid = e instanceof Error && e.name === 'TimeoutError';
			throw new KildeFeil(tid ? 'TIDSAVBRUDD' : 'NETTFEIL', `${navn} svarte ikke.`);
		}
		if (!res.ok) {
			await res.body?.cancel();
			throw new KildeFeil(`HTTP_${res.status}`, `${navn} svarte med ${res.status}.`);
		}
		try {
			return await res.json();
		} catch {
			throw new KildeFeil('UGYLDIG_SVAR', `${navn} svarte ikke med JSON.`);
		}
	}

	return function hent<T>(sti: string): Promise<T> {
		const naa = klokke();
		const lagret = cache.get(sti);
		if (lagret && lagret.utloper > naa) return lagret.svar as Promise<T>;
		const svar = hentEn(sti);
		cache.set(sti, { utloper: naa + ttlMs, svar });
		svar.catch(() => {
			if (cache.get(sti)?.svar === svar) cache.delete(sti);
		});
		return svar as Promise<T>;
	};
}

/** Kaster `UGYLDIG_SVAR` når svaret ikke har formen klienten venter. */
export function krev(ok: unknown, navn: string): asserts ok {
	if (!ok) throw new KildeFeil('UGYLDIG_SVAR', `${navn} svarte med en ukjent form.`);
}
