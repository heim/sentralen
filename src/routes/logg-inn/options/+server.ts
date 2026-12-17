import { auth } from '#lib/server/auth.ts';
import { clientAddress, jsonNoStore, refused } from '#lib/server/http.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	try {
		const ip = clientAddress(request, getClientAddress);
		return jsonNoStore(await auth().passkeys.loginOptions({ ip }));
	} catch (e) {
		return refused(e, 'innlogging_feilet');
	}
};
