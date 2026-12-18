import type { Lager } from '#lib/tavle.ts';
import { db } from './db.ts';
import { lesOppsett } from './innstillinger.ts';
import { KildeFeil, lagHenter, type Fetch, type Henter } from './kilder/http.ts';

/**
 * Lagerverdien: dagens tall fra Varebok, de nattlige bildene Sentralen tar selv (det eneste
 * Sentralen lagrer), og månedsgrafen som setter dem sammen med Vareboks historikk.
 */

export interface Bilde {
	dato: string;
	verdi: number;
}

export interface Lagerverdi {
	dato: string;
	lagerverdiNok: number;
	produkter: number;
}

/** Dagens lagerverdi fra Varebok (`/api/v1/lagerverdi`). `dato` er dagen i Oslo. */
export async function lesLagerverdi(hent: Henter): Promise<Lagerverdi> {
	return hent<Lagerverdi>(
		'/api/v1/lagerverdi',
		(s) =>
			typeof s.lagerverdiNok === 'number' &&
			typeof s.produkter === 'number' &&
			/^\d{4}-\d{2}-\d{2}$/.test(s.dato)
	);
}

/** Bildene fra og med `fra` (ÅÅÅÅ-MM-DD), eldste først. */
export async function hentBilder(fra: string): Promise<Bilde[]> {
	const rader = await db()<{ dato: string; verdi_nok: number }[]>`
		select dato::text, verdi_nok from lagerverdi_bilder where dato >= ${fra} order by dato
	`;
	return rader.map((r) => ({ dato: r.dato, verdi: r.verdi_nok }));
}

/**
 * Det nattlige bildet: dagens lagerverdi fra Varebok, lagret for dagen Varebok oppgir. Kjøres flere
 * ganger samme dag, står det siste. Henter alltid fersk, uten tavlas cache.
 */
export async function nattligBilde(valg: { fetch?: Fetch } = {}): Promise<Lagerverdi> {
	const { varebok } = await lesOppsett();
	if (!varebok.nokkel) throw new KildeFeil('MANGLER_NOKKEL', 'Ingen nøkkel for Varebok.');
	const hent = lagHenter({
		navn: 'Varebok',
		url: varebok.url,
		nokkel: varebok.nokkel,
		fetch: valg.fetch,
		ttlMs: 0
	});
	const lv = await lesLagerverdi(hent);
	await db()`
		insert into lagerverdi_bilder (dato, verdi_nok, produkter)
		values (${lv.dato}, ${Math.round(lv.lagerverdiNok)}, ${lv.produkter})
		on conflict (dato) do update
		set verdi_nok = excluded.verdi_nok, produkter = excluded.produkter, tatt = now()
	`;
	return lv;
}

const MAANEDER = [
	'jan',
	'feb',
	'mar',
	'apr',
	'mai',
	'jun',
	'jul',
	'aug',
	'sep',
	'okt',
	'nov',
	'des'
];

/** ÅÅÅÅ-MM-DD `dager` dager før `iso`. */
export function dagerFor(iso: string, dager: number): string {
	const [y, m, d] = iso.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d - dager)).toISOString().slice(0, 10);
}

/**
 * Lagerverdien ved utgangen av hver av de siste tolv månedene, eldste først; denne måneden er dagens
 * verdi. Et nattlig bilde går foran Vareboks historikk (som er regnet baklengs og er et anslag). En
 * måned uten tall faller ut av grafen, og uten tall for forrige måned er det ingen sammenligning.
 */
export function lagerPerMaaned(
	idag: string,
	verdi: number,
	historikk: { dato: string; verdiNok: number }[],
	bilder: Bilde[]
): Lager {
	const paaDag = new Map<string, number>();
	for (const h of historikk) paaDag.set(h.dato, h.verdiNok);
	for (const b of bilder) paaDag.set(b.dato, b.verdi);

	const [y, m] = idag.split('-').map(Number);
	const perMaaned: Lager['perMaaned'] = [];
	let verdiForrigeMaaned: number | null = null;
	for (let tilbake = 11; tilbake >= 0; tilbake--) {
		const maaned = m - 1 - tilbake;
		const navn = MAANEDER[((maaned % 12) + 12) % 12];
		if (tilbake === 0) {
			perMaaned.push({ maaned: navn, verdi });
			continue;
		}
		const slutt = new Date(Date.UTC(y, maaned + 1, 0)).toISOString().slice(0, 10);
		const v = paaDag.get(slutt);
		if (v === undefined) continue;
		perMaaned.push({ maaned: navn, verdi: Math.round(v) });
		if (tilbake === 1) verdiForrigeMaaned = Math.round(v);
	}
	return { verdi: Math.round(verdi), verdiForrigeMaaned, perMaaned };
}
