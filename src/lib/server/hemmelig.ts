import { open, parseMasterKey, seal, type DataKey } from '@kreativtorke/common/krypto';

/**
 * Kryptering av nøklene Sentralen lagrer selv (innstillingene), med `common/krypto` (K2) og
 * hovednøkkelen i `CREDENTIAL_ENC_KEY` (32 byte i base64, som i Varebok). Nøkkelen bor bare i
 * miljøet; databasen har bare chifferteksten. Uten en gyldig nøkkel lagres og leses ingenting.
 */

/** Id-en som står i hodet på chifferteksten. Én hovednøkkel, ingen rotasjon ennå. */
const NOKKEL_ID = '5e17a1e0-0000-4000-8000-000000000001';

export type NokkelStatus = 'ok' | 'mangler' | 'ugyldig';

export class HemmeligFeil extends Error {
	readonly code: string;
	constructor(code: 'MANGLER_KRYPTERINGSNOKKEL' | 'UGYLDIG_KRYPTERINGSNOKKEL') {
		super(code);
		this.name = 'HemmeligFeil';
		this.code = code;
	}
}

export function nokkelStatus(): NokkelStatus {
	try {
		dataKey();
		return 'ok';
	} catch (e) {
		return e instanceof HemmeligFeil && e.code === 'MANGLER_KRYPTERINGSNOKKEL'
			? 'mangler'
			: 'ugyldig';
	}
}

function dataKey(): DataKey {
	const verdi = process.env.CREDENTIAL_ENC_KEY?.trim();
	if (!verdi) throw new HemmeligFeil('MANGLER_KRYPTERINGSNOKKEL');
	try {
		return { id: NOKKEL_ID, key: parseMasterKey(verdi) };
	} catch {
		throw new HemmeligFeil('UGYLDIG_KRYPTERINGSNOKKEL');
	}
}

/** `kontekst` binder chifferteksten til stedet den lagres (f.eks. kilden og feltet). */
export function krypter(tekst: string, kontekst: string): Buffer {
	return seal(dataKey(), Buffer.from(tekst, 'utf8'), kontekst);
}

export function dekrypter(blob: Uint8Array, kontekst: string): string {
	return open(dataKey(), blob, kontekst).toString('utf8');
}
