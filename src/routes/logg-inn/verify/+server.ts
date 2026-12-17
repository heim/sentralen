import { auth } from '#lib/server/auth.ts';
import { setSessionCookie } from '#lib/server/cookies.ts';
import { jsonNoStore, readBody, refused } from '#lib/server/http.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = await readBody(request);
	try {
		const { userId } = await auth().passkeys.verifyLogin({
			challengeId: body.challengeId,
			response: body.response
		} as never);
		setSessionCookie(cookies, await auth().sessions.create(userId));
		return jsonNoStore({ next: '/' });
	} catch (e) {
		return refused(e, 'innlogging_feilet');
	}
};
