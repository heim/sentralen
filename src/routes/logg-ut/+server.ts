import { redirect } from '@sveltejs/kit';
import { auth, SESSION_COOKIE } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies }) => {
	const token = cookies.get(SESSION_COOKIE);
	if (token) {
		const { cookie } = await auth().sessions.end(token);
		cookies.delete(cookie.name, { path: '/' });
	}
	redirect(303, '/logg-inn');
};
