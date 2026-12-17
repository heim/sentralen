/**
 * Sikkerhetshodene på alt appen svarer med. CSP setter SvelteKit på sidene (vite.config.ts);
 * X-Frame-Options dekker også svar som ikke er sider. Alt bak innloggingen mellomlagres aldri.
 */
export function setSecurityHeaders(
	headers: Headers,
	opts: { isPublic: boolean; production: boolean }
) {
	headers.set('x-content-type-options', 'nosniff');
	headers.set('referrer-policy', 'same-origin');
	headers.set('x-frame-options', 'DENY');
	if (opts.production) headers.set('strict-transport-security', 'max-age=31536000');
	if (!opts.isPublic) headers.set('cache-control', 'no-store');
}
