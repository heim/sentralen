import type { Cookies } from '@sveltejs/kit';

interface CookieSpec {
	name: string;
	options: { path: string; httpOnly: boolean; sameSite: 'lax'; secure: boolean; expires?: Date };
}

/**
 * Setter øktcookien slik okter-modulen beskriver den (navn og opsjoner derfra, aldri våre egne).
 * `secure` virker også mot localhost.
 */
export function setSessionCookie(cookies: Cookies, session: { token: string; cookie: CookieSpec }) {
	cookies.set(session.cookie.name, session.token, session.cookie.options);
}
