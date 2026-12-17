import { PasskeyError } from '@kreativtorke/common/passkey';
import { log } from './log.ts';

/** JSON-svar som aldri mellomlagres. */
export function jsonNoStore(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
	});
}

/** Leser JSON-bodyen, høyst 64 kB. Alt annet gir et tomt objekt. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
	try {
		const text = await request.text();
		if (text.length > 65_536) return {};
		const value = JSON.parse(text);
		return value && typeof value === 'object' ? value : {};
	} catch {
		return {};
	}
}

/** Alle avslag ser like ut utad; koden logges. */
export function refused(e: unknown, error: string) {
	const code = e instanceof PasskeyError ? e.code : 'UKJENT';
	log.info(`[innlogging] avvist (${code})`);
	const status = code === 'RATE_LIMITED' ? 429 : 400;
	return jsonNoStore({ error }, status);
}

/** Klientens adresse bak Railways proxy. */
export function clientAddress(request: Request, fallback: () => string): string {
	const forwarded = request.headers.get('x-forwarded-for');
	if (forwarded) return forwarded.split(',')[0].trim();
	try {
		return fallback();
	} catch {
		return 'ukjent';
	}
}
