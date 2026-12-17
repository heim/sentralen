import { auth, ownerId, setupAllowed } from '#lib/server/auth.ts';
import { config } from '#lib/server/config.ts';
import { jsonNoStore, readBody, refused } from '#lib/server/http.ts';
import type { RequestHandler } from './$types';

/** Første passkey: bare med engangsnøkkelen og bare når ingen passkey finnes. */
export const POST: RequestHandler = async ({ request }) => {
	const body = await readBody(request);
	if (!(await setupAllowed(body.token))) return jsonNoStore({ error: 'ikke_tillatt' }, 403);
	try {
		return jsonNoStore(
			await auth().passkeys.registrationOptions({
				kind: 'recovery',
				userId: await ownerId(),
				userName: config.ownerEmail || 'eier'
			})
		);
	} catch (e) {
		return refused(e, 'registrering_feilet');
	}
};
