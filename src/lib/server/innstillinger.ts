import { errorCode } from '@kreativtorke/common/logg';
import { config } from './config.ts';
import { db } from './db.ts';
import { dekrypter, krypter, nokkelStatus } from './hemmelig.ts';
import { lagHenter, type Fetch } from './kilder/http.ts';
import { log } from './log.ts';

/**
 * Innstillingene for kildene, som i Varebok og Postkassa: adressen og nøkkelen per kilde, lagret ett
 * felt om gangen i `kilde_innstillinger`, nøkkelen kryptert (hemmelig.ts). En lagret verdi går foran
 * Railway-variabelen, som ellers brukes. Ingenting herfra gir en nøkkel ut av serveren: sidene får
 * bare vite om den er satt.
 *
 * Reglene for feltene (tolking, fletting, statusen) bor her, ikke i rutene.
 */

export type KildeId = 'varebok' | 'postkassa';
export type Felt = 'url' | 'nokkel';

interface KildeInfo {
	navn: string;
	standardUrl: string;
	miljoUrl: () => string | undefined;
	miljoNokkel: () => string;
	/** Formen på nøkkelen, og hvordan den beskrives i en feilmelding. */
	nokkel: { form: RegExp; beskrivelse: string };
	/** Stien testen kaller: svarer den, virker adressen og nøkkelen. */
	teststi: string;
}

export const KILDER: Record<KildeId, KildeInfo> = {
	varebok: {
		navn: 'Varebok',
		standardUrl: 'https://varebok.no',
		miljoUrl: () => process.env.VAREBOK_URL,
		miljoNokkel: () => config.varebokApiKey,
		nokkel: {
			form: /^rk_[0-9a-f]{64}$/,
			beskrivelse: '«rk_» og 64 tegn fra varebok.no/innstillinger/api'
		},
		teststi: '/api/v1/lagerverdi'
	},
	postkassa: {
		navn: 'Postkassa',
		standardUrl: 'https://postkassa.krto.no',
		miljoUrl: () => process.env.POSTKASSA_URL,
		miljoNokkel: () => config.postkassaApiKey,
		nokkel: {
			form: /^pk_api_[A-Za-z0-9_-]{16,}$/,
			beskrivelse: '«pk_api_» fra Postkassas /innstillinger/api'
		},
		teststi: '/api/v1/status'
	}
};

export const erKilde = (x: unknown): x is KildeId => x === 'varebok' || x === 'postkassa';
export const erFelt = (x: unknown): x is Felt => x === 'url' || x === 'nokkel';

const kontekst = (kilde: KildeId) => `sentralen:kilde:${kilde}:nokkel`;

/** Øker ved hver endring, så tavla vet at kildene må lages på nytt. */
let versjon = 0;
export const oppsettVersjon = () => versjon;

interface Rad {
	kilde: KildeId;
	url: string | null;
	nokkel_kryptert: Uint8Array | null;
	oppdatert: Date;
}

async function rader(): Promise<Map<KildeId, Rad>> {
	const r = await db()<
		Rad[]
	>`select kilde, url, nokkel_kryptert, oppdatert from kilde_innstillinger`;
	return new Map(r.map((x) => [x.kilde, x]));
}

/** Nøkkelen i raden, eller null når den ikke er lagret eller ikke kan leses. */
function lesNokkel(rad: Rad | undefined): { nokkel: string | null; ulesbar: boolean } {
	if (!rad?.nokkel_kryptert) return { nokkel: null, ulesbar: false };
	try {
		return { nokkel: dekrypter(rad.nokkel_kryptert, kontekst(rad.kilde)), ulesbar: false };
	} catch (e) {
		log.warn(`[innstillinger] ${rad.kilde}-nøkkelen kan ikke leses (${errorCode(e)})`);
		return { nokkel: null, ulesbar: true };
	}
}

export interface Kildeoppsett {
	url: string;
	nokkel: string;
	/** Hvor nøkkelen kommer fra, eller null når den mangler (da er kilden dummy). */
	fra: 'innstillinger' | 'railway' | null;
}

export type Oppsett = Record<KildeId, Kildeoppsett>;

function utenSkraastrek(url: string) {
	return url.trim().replace(/\/+$/, '');
}

/** Adressen og nøkkelen kildene bruker nå: det lagrede, ellers Railway-variablene. */
export async function lesOppsett(): Promise<Oppsett> {
	return (await lesOppsettMedStatus()).oppsett;
}

/**
 * Som `lesOppsett`, og sier om innstillingene ble lest. `lest: false` betyr at databasen ikke svarte
 * og at oppsettet bare er reserven fra miljøet, så den som cacher det, må prøve igjen.
 */
export async function lesOppsettMedStatus(): Promise<{ oppsett: Oppsett; lest: boolean }> {
	let lagret = new Map<KildeId, Rad>();
	let lest = true;
	try {
		lagret = await rader();
	} catch (e) {
		lest = false;
		log.warn(`[innstillinger] kunne ikke leses, bruker miljøet (${errorCode(e)})`);
	}
	const en = (kilde: KildeId): Kildeoppsett => {
		const info = KILDER[kilde];
		const rad = lagret.get(kilde);
		const url = utenSkraastrek(rad?.url ?? info.miljoUrl() ?? info.standardUrl);
		const { nokkel } = lesNokkel(rad);
		if (nokkel) return { url, nokkel, fra: 'innstillinger' };
		const miljo = info.miljoNokkel();
		return miljo ? { url, nokkel: miljo, fra: 'railway' } : { url, nokkel: '', fra: null };
	};
	return { oppsett: { varebok: en('varebok'), postkassa: en('postkassa') }, lest };
}

export interface FeltSide {
	felt: Felt;
	navn: string;
	hemmelig: boolean;
	/** Klarteksten for adressen (lagret eller standarden); alltid null for nøkkelen. */
	verdi: string | null;
	/** Lagret på denne siden. */
	satt: boolean;
	/** For nøkkelen: brukes Railway-variabelen fordi ingen er lagret her? */
	fraRailway: boolean;
}

export interface KildeSide {
	kilde: KildeId;
	navn: string;
	felter: FeltSide[];
	oppdatert: string | null;
	/** Nøkkelen er lagret, men kan ikke leses med dagens CREDENTIAL_ENC_KEY. */
	ulesbar: boolean;
	klar: boolean;
	beskrivelse: string;
}

export async function kildeSide(kilde: KildeId): Promise<KildeSide> {
	const info = KILDER[kilde];
	const rad = (await rader()).get(kilde);
	const { nokkel, ulesbar } = lesNokkel(rad);
	const miljo = !nokkel && Boolean(info.miljoNokkel());
	return {
		kilde,
		navn: info.navn,
		felter: [
			{
				felt: 'url',
				navn: 'Adresse',
				hemmelig: false,
				verdi: utenSkraastrek(rad?.url ?? info.miljoUrl() ?? info.standardUrl),
				satt: Boolean(rad?.url),
				fraRailway: false
			},
			{
				felt: 'nokkel',
				navn: 'API-nøkkel',
				hemmelig: true,
				verdi: null,
				// Lagret selv om den ikke kan leses, så den kan fjernes (`ulesbar` sier resten).
				satt: Boolean(rad?.nokkel_kryptert),
				fraRailway: miljo
			}
		],
		oppdatert: rad ? rad.oppdatert.toISOString() : null,
		ulesbar,
		klar: Boolean(nokkel) || miljo,
		beskrivelse: info.nokkel.beskrivelse
	};
}

export type Svar = { ok: true } | { feil: string };

function krypteringsfeil(): string | null {
	const s = nokkelStatus();
	if (s === 'mangler')
		return 'CREDENTIAL_ENC_KEY er ikke satt på Railway – ingenting kan lagres her.';
	if (s === 'ugyldig')
		return 'CREDENTIAL_ENC_KEY er ugyldig (må være 32 byte i base64) – ingenting kan lagres her.';
	return null;
}

/** Godtar URL-parseren adressen uendret (gyldig port og vertsnavn)? */
function kanParses(url: string) {
	try {
		const u = new URL(url);
		return u.origin === url;
	} catch {
		return false;
	}
}

/** Tolker verdien for feltet: adressen som https uten sti, nøkkelen i formen kilden gir. */
export function tolkFelt(
	kilde: KildeId,
	felt: Felt,
	raa: unknown
): { verdi: string } | { feil: string } {
	const verdi = typeof raa === 'string' ? raa.trim() : '';
	if (!verdi) return { feil: 'Skriv inn en verdi.' };
	if (felt === 'url') {
		// Bare protokoll, vertsnavn og port er lov, og ingen av dem skiller mellom store og små
		// bokstaver; klienten krever «https://» med små.
		const url = utenSkraastrek(verdi).toLowerCase();
		if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/.test(url) || !kanParses(url))
			return { feil: 'Adressen må være https og uten sti, f.eks. https://varebok.no.' };
		return { verdi: url };
	}
	const info = KILDER[kilde];
	if (!info.nokkel.form.test(verdi))
		return {
			feil: `Det ser ikke ut som en nøkkel fra ${info.navn}: den starter med ${info.nokkel.beskrivelse}.`
		};
	return { verdi };
}

export async function lagreFelt(kilde: KildeId, felt: Felt, raa: unknown): Promise<Svar> {
	const krypt = krypteringsfeil();
	if (krypt) return { feil: krypt };
	const tolket = tolkFelt(kilde, felt, raa);
	if ('feil' in tolket) return tolket;
	if (felt === 'url') {
		await db()`
			insert into kilde_innstillinger (kilde, url) values (${kilde}, ${tolket.verdi})
			on conflict (kilde) do update set url = excluded.url, oppdatert = now()
		`;
	} else {
		const blob = krypter(tolket.verdi, kontekst(kilde));
		await db()`
			insert into kilde_innstillinger (kilde, nokkel_kryptert) values (${kilde}, ${blob})
			on conflict (kilde) do update set nokkel_kryptert = excluded.nokkel_kryptert, oppdatert = now()
		`;
	}
	versjon++;
	log.info(`[innstillinger] ${kilde} ${felt} lagret`);
	return { ok: true };
}

/** Tar bort ett felt; uten felt igjen forsvinner raden, og Railway-variablene gjelder igjen. */
export async function fjernFelt(kilde: KildeId, felt: Felt): Promise<Svar> {
	const sql = db();
	await sql.begin(async (tx) => {
		if (felt === 'url')
			await tx`update kilde_innstillinger set url = null, oppdatert = now() where kilde = ${kilde} and nokkel_kryptert is not null`;
		else
			await tx`update kilde_innstillinger set nokkel_kryptert = null, oppdatert = now() where kilde = ${kilde} and url is not null`;
		await tx`
			delete from kilde_innstillinger where kilde = ${kilde}
			and (${felt} = 'url' and nokkel_kryptert is null or ${felt} = 'nokkel' and url is null)
		`;
	});
	versjon++;
	log.info(`[innstillinger] ${kilde} ${felt} fjernet`);
	return { ok: true };
}

/**
 * Prøver adressen og nøkkelen kilden bruker nå. Svaret sier bare om kilden svarte – aldri tallene.
 */
export async function testKilde(
	kilde: KildeId,
	valg: { fetch?: Fetch } = {}
): Promise<{ ok: boolean; melding: string }> {
	const info = KILDER[kilde];
	const o = (await lesOppsett())[kilde];
	if (!o.nokkel) return { ok: false, melding: `Ingen nøkkel for ${info.navn} er lagt inn.` };
	const hent = lagHenter({
		navn: info.navn,
		url: o.url,
		nokkel: o.nokkel,
		fetch: valg.fetch,
		ttlMs: 0
	});
	try {
		await hent(info.teststi);
		return { ok: true, melding: `${info.navn} svarte, og nøkkelen virker.` };
	} catch (e) {
		const kode = errorCode(e);
		if (kode === 'HTTP_401' || kode === 'HTTP_403')
			return { ok: false, melding: `${info.navn} avviste nøkkelen (${kode.slice(5)}).` };
		if (kode === 'IKKE_HTTPS') return { ok: false, melding: 'Adressen må være https.' };
		if (kode.startsWith('HTTP_'))
			return { ok: false, melding: `${info.navn} svarte med feil (${kode.slice(5)}).` };
		return { ok: false, melding: `${info.navn} svarte ikke (${kode}).` };
	}
}

export interface OversiktRad {
	id: string;
	navn: string;
	tilstand: 'ok' | 'varsel' | 'av';
	tekst: string;
	lenke?: string;
}

/** Statusradene på Oversikten. Ingen verdier, bare om noe er satt opp. */
export async function oversikt(): Promise<OversiktRad[]> {
	const sql = db();
	const [o, krypt, [bilde], [konto]] = await Promise.all([
		lesOppsett(),
		Promise.resolve(nokkelStatus()),
		sql<{ dato: string | null }[]>`select max(dato)::text as dato from lagerverdi_bilder`,
		sql<{ epost: string | null; passkeys: number }[]>`
			select (select email from users order by created_at limit 1) as epost,
				(select count(*)::int from passkeys) as passkeys
		`
	]);
	const kildeRad = (kilde: KildeId): OversiktRad => {
		const k = o[kilde];
		const navn = KILDER[kilde].navn;
		const lenke = `/innstillinger/${kilde}`;
		if (k.fra === 'innstillinger')
			return {
				id: kilde,
				navn,
				tilstand: 'ok',
				tekst: 'Koblet til med nøkkelen lagt inn her',
				lenke
			};
		if (k.fra === 'railway')
			return {
				id: kilde,
				navn,
				tilstand: 'ok',
				tekst: 'Koblet til med nøkkelen fra Railway',
				lenke
			};
		return {
			id: kilde,
			navn,
			tilstand: 'av',
			tekst: 'Ikke satt opp – tavla viser dummy-data',
			lenke
		};
	};
	const datoTekst = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
	return [
		kildeRad('varebok'),
		kildeRad('postkassa'),
		{
			id: 'shopify',
			navn: 'Shopify',
			tilstand: 'av',
			tekst: 'Ikke koblet til ennå – tavla viser dummy-data'
		},
		{ id: 'broa', navn: 'Broa', tilstand: 'av', tekst: 'Ikke koblet til ennå' },
		{
			id: 'kryptering',
			navn: 'Krypteringsnøkkel',
			tilstand: krypt === 'ok' ? 'ok' : 'varsel',
			tekst:
				krypt === 'ok'
					? 'CREDENTIAL_ENC_KEY er satt'
					: krypt === 'mangler'
						? 'CREDENTIAL_ENC_KEY mangler på Railway – nøkler kan ikke lagres'
						: 'CREDENTIAL_ENC_KEY er ugyldig – nøkler kan ikke lagres'
		},
		{
			id: 'bilde',
			navn: 'Nattlig bilde',
			tilstand: bilde?.dato ? 'ok' : 'av',
			tekst: bilde?.dato
				? `Siste bilde av lagerverdien: ${datoTekst(bilde.dato)}`
				: 'Ingen bilder ennå – cron-tjenesten tar dem hver natt'
		},
		{
			id: 'konto',
			navn: 'Konto',
			tilstand: konto?.passkeys ? 'ok' : 'varsel',
			tekst: `${konto?.epost ?? 'Ingen eier'} · ${konto?.passkeys ?? 0} ${konto?.passkeys === 1 ? 'passkey' : 'passkeys'}`,
			lenke: '/innstillinger/konto'
		}
	];
}

/** Kontoen: eieren og passkeyene, uten nøkkelmateriale. */
export async function kontoSide() {
	const sql = db();
	const [eier] = await sql<
		{ email: string }[]
	>`select email from users order by created_at limit 1`;
	const passkeys = await sql<{ name: string; created_at: Date; last_used_at: Date | null }[]>`
		select name, created_at, last_used_at from passkeys order by created_at
	`;
	return {
		epost: eier?.email ?? null,
		passkeys: passkeys.map((p) => ({
			navn: p.name,
			laget: p.created_at.toISOString(),
			sistBrukt: p.last_used_at?.toISOString() ?? null
		}))
	};
}
