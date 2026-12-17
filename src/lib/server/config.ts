/**
 * All konfigurasjon, lest fra process.env ved hvert kall (testene setter miljøet selv). Ingen
 * $env-import, så testene kan bruke modulene uten SvelteKit.
 */
export const config = {
	get isProduction() {
		return process.env.NODE_ENV === 'production';
	},
	get databaseUrl() {
		return process.env.DATABASE_URL ?? 'postgres://sentralen:sentralen@localhost:5432/sentralen';
	},
	/** Adressen appen nås på. WebAuthn binder passkeyene til vertsnavnet her. */
	get origin() {
		return (process.env.SENTRALEN_ORIGIN ?? 'http://localhost:5173').replace(/\/+$/, '');
	},
	/** Eierens e-post. Navnet på passkeyen; ingen e-post sendes. */
	get ownerEmail() {
		return (process.env.SENTRALEN_OWNER_EMAIL ?? '').trim().toLowerCase();
	},
	/** Engangsnøkkelen for første passkey. Virker bare så lenge ingen passkey finnes. */
	get setupToken() {
		return process.env.SENTRALEN_SETUP_TOKEN ?? '';
	},
	/** Commit-en som kjører, fra Railway. */
	get version() {
		return process.env.RAILWAY_GIT_COMMIT_SHA ?? 'lokal';
	}
};

/** Det som mangler eller er feil. Appen starter ikke i produksjon med problemer. */
export function configProblems(): string[] {
	const problems: string[] = [];
	if (!process.env.DATABASE_URL) problems.push('DATABASE_URL mangler');
	if (!process.env.SENTRALEN_ORIGIN) problems.push('SENTRALEN_ORIGIN mangler');
	else if (!/^https:\/\/[^/]+$/.test(config.origin))
		problems.push('SENTRALEN_ORIGIN må være https');
	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(config.ownerEmail))
		problems.push('SENTRALEN_OWNER_EMAIL mangler');
	if (config.setupToken && config.setupToken.length < 24)
		problems.push('SENTRALEN_SETUP_TOKEN er for kort');
	return problems;
}
