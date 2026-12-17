import { auth, ownerId, setupAllowed } from '#lib/server/auth.ts';
import { setSessionCookie } from '#lib/server/cookies.ts';
import { jsonNoStore, readBody, refused } from '#lib/server/http.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = await readBody(request);
	if (!(await setupAllowed(body.token))) return jsonNoStore({ error: 'ikke_tillatt' }, 403);
	try {
		const userId = await ownerId();
		await auth().passkeys.verifyRegistration({
			kind: 'recovery',
			userId,
			challengeId: body.challengeId,
			response: body.response,
			name: typeof body.name === 'string' && body.name.trim() ? body.name : 'Første passkey',
			// Samme transaksjon som lagringen: finnes det allerede en passkey, lagres ikke denne.
			onRegistered: async (tx: import('postgres').TransactionSql) => {
				const [row] = await tx<{ n: number }[]>`select count(*)::int as n from passkeys`;
				if (row.n > 0) throw new Error('passkey finnes');
			}
		} as never);
		setSessionCookie(cookies, await auth().sessions.create(userId));
		return jsonNoStore({ next: '/' });
	} catch (e) {
		return refused(e, 'registrering_feilet');
	}
};
