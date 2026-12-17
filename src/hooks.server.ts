import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { errorCode } from '@kreativtorke/common/logg';
import { ownerId, SESSION_COOKIE, sessionUser } from '#lib/server/auth.ts';
import { config, configProblems } from '#lib/server/config.ts';
import { setSecurityHeaders } from '#lib/server/headers.ts';
import { log } from '#lib/server/log.ts';

/** Stier uten innlogging: helsesjekken, innloggingen og oppsettet av første passkey. */
const PUBLIC = ['/health', '/logg-inn', '/oppsett', '/favicon.svg'];

export const init: ServerInit = async () => {
	if (building) return;
	if (config.isProduction) {
		const problems = configProblems();
		if (problems.length) throw new Error(`Feil konfigurasjon: ${problems.join(', ')}`);
	}
	try {
		await ownerId();
	} catch (e) {
		log.warn(`[oppstart] eierraden ble ikke laget (${errorCode(e)})`);
	}
};

/**
 * Kommer forespørselen fra appen selv? Origin sammenlignes på vertsnavn (bak Railways proxy er
 * protokollen http internt). Uten Origin avgjør Sec-Fetch-Site, som en annen side ikke kan sette.
 */
export function sameOrigin(origin: string | null, fetchSite: string | null, host: string) {
	if (origin && origin !== 'null') {
		try {
			return new URL(origin).host === host;
		} catch {
			return false;
		}
	}
	return fetchSite === 'same-origin';
}

export function isPublicPath(path: string) {
	return PUBLIC.some((p) => path === p || path.startsWith(`${p}/`));
}

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	const isPublic = isPublicPath(path);

	if (
		event.request.method !== 'GET' &&
		event.request.method !== 'HEAD' &&
		!sameOrigin(
			event.request.headers.get('origin'),
			event.request.headers.get('sec-fetch-site'),
			event.url.host
		)
	) {
		return new Response('Feil origin', { status: 403 });
	}

	event.locals.userId = await sessionUser(event.cookies.get(SESSION_COOKIE));
	if (!isPublic && !event.locals.userId) {
		if (event.request.method === 'GET') redirect(303, '/logg-inn');
		return new Response('Ikke innlogget', { status: 401 });
	}

	const response = await resolve(event);
	setSecurityHeaders(response.headers, { isPublic, production: config.isProduction });
	return response;
};
