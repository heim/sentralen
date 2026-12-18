/**
 * Formen på dataene driftstavla viser. Delt mellom serveren (som henter fra kildene) og sidene.
 * Beløp er hele kroner eks. mva, datoer ÅÅÅÅ-MM-DD.
 */

export type FlisId = 'utsolgt' | 'paavei' | 'planlagt' | 'salg' | 'kunder' | 'lager' | 'angrerett';

export const FLISER: FlisId[] = [
	'utsolgt',
	'paavei',
	'planlagt',
	'salg',
	'kunder',
	'lager',
	'angrerett'
];

/** Hvor tallene kommer fra. */
export type KildeNavn = 'Varebok' | 'Shopify' | 'Postkassa' | 'Broa' | 'Sentralen';

export interface UtsolgtVare {
	sku: string;
	navn: string;
	merke: string;
	solgt3mnd: number;
	/** Null når varen ikke har et mottatt innkjøp å måle mot. */
	dagerSidenInnkjop: number | null;
	paaVei: boolean;
}

export interface Utsolgt {
	antall: number;
	varer: UtsolgtVare[];
}

export interface PaaVei {
	sum: number;
	/** `ventet` er ÅÅÅÅ-MM-DD, eller null når ordren verken har dato eller ledetid. */
	ordrer: {
		nummer: string;
		leverandor: string;
		linjer: number;
		ventet: string | null;
		frakt: string;
	}[];
	iRute: boolean;
}

export interface Planlagt {
	sum: number;
	utkast: { nummer: string; leverandor: string; maaned: string; sum: number }[];
	fraktAvklart: boolean;
}

export interface Salg {
	brutto: number;
	bruttoForrige: number;
	ordrer: number;
	ordrerForrige: number;
	/** Ordrer per uke, eldste først, 12 uker. */
	perUke: { uke: number; ordrer: number }[];
}

export interface Kunder {
	nye: number;
	tilbake: number;
}

export interface Lager {
	verdi: number;
	/** Null når det ikke finnes tall for utgangen av forrige måned. */
	verdiForrigeMaaned: number | null;
	/** Lagerverdi ved utgangen av hver måned, eldste først, 12 måneder. */
	perMaaned: { maaned: string; verdi: number }[];
}

export interface Angrerett {
	sum: number;
	ordrer: number;
	reeltTap: number;
}

/** Tallene i toppen. Null når kilden ikke er koblet til eller ikke svarte; da vises de ikke. */
export interface Status {
	postkassaUbesvart: number | null;
	varebokPaaVei: number | null;
	broaIkkeBokfort: number | null;
}

export interface FlisData {
	utsolgt: Utsolgt;
	paavei: PaaVei;
	planlagt: Planlagt;
	salg: Salg;
	kunder: Kunder;
	lager: Lager;
	angrerett: Angrerett;
}

/** Svaret for én flis: tallene, eller at kilden ikke svarte. */
export type Flis<K extends FlisId = FlisId> =
	| { id: K; ok: true; data: FlisData[K]; kilde: KildeNavn; hentet: string; dummy: boolean }
	| { id: K; ok: false; kilde: KildeNavn; hentet: string; dummy: boolean };

export interface Tavle {
	fliser: { [K in FlisId]: Flis<K> };
	status: Status | null;
	/** Er noe av dette dummy-data? */
	dummy: boolean;
	/** Kildene som ikke er koblet til ennå, i fast rekkefølge. */
	ikkeKoblet: KildeNavn[];
	hentet: string;
}

export const MAANEDER = [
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

/**
 * Tolv plasser for månedsgrafen, som slutter på den siste måneden i `perMaaned` (denne måneden).
 * En måned uten tall får `null`, så grafen holder plassen og tegner et hull i stedet for å trekke
 * linjen rett over den.
 */
export function maanedsplasser(perMaaned: { maaned: string; verdi: number }[]): {
	etiketter: string[];
	verdier: (number | null)[];
} {
	const siste = MAANEDER.indexOf(perMaaned.at(-1)?.maaned ?? '');
	if (siste < 0)
		return { etiketter: perMaaned.map((m) => m.maaned), verdier: perMaaned.map((m) => m.verdi) };
	const etiketter = Array.from({ length: 12 }, (_, i) => MAANEDER[(siste + 1 + i) % 12]);
	const verdier: (number | null)[] = etiketter.map(() => null);
	for (const m of perMaaned) {
		const i = etiketter.indexOf(m.maaned);
		if (i >= 0) verdier[i] = m.verdi;
	}
	return { etiketter, verdier };
}

/** Hele kroner med mellomrom som tusenskille: 30 926 kr. */
export function kr(n: number): string {
	const tall = Math.round(Math.abs(n))
		.toString()
		.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
	return `${n < 0 ? '−' : ''}${tall}\u00a0kr`;
}

/** Endring i prosent mot forrige periode, med fortegn: «+12 %», «−3 %». */
export function endring(naa: number, forrige: number): string {
	if (!forrige) return '–';
	const p = Math.round(((naa - forrige) / forrige) * 100);
	return `${p > 0 ? '+' : p < 0 ? '−' : '±'}${Math.abs(p)}\u00a0%`;
}

/** ÅÅÅÅ-MM-DD til DD.MM.ÅÅÅÅ. */
export function dato(iso: string): string {
	const [y, m, d] = iso.slice(0, 10).split('-');
	return `${d}.${m}.${y}`;
}

/** Leser en lagret rekkefølge og faller tilbake til standarden når den ikke passer. */
export function gyldigRekkefolge(lagret: unknown): FlisId[] {
	if (
		Array.isArray(lagret) &&
		lagret.length === FLISER.length &&
		FLISER.every((id) => lagret.includes(id))
	) {
		return lagret as FlisId[];
	}
	return [...FLISER];
}

/** Flytter `fra` til plassen der `til` står. */
export function flytt(rekkefolge: FlisId[], fra: FlisId, til: FlisId): FlisId[] {
	if (fra === til || !rekkefolge.includes(fra) || !rekkefolge.includes(til)) return rekkefolge;
	const uten = rekkefolge.filter((id) => id !== fra);
	uten.splice(uten.indexOf(til), 0, fra);
	return uten;
}
