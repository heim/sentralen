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
	/** Varebok: adressen og lesenøkkelen (lages på varebok.no/innstillinger). Uten nøkkel: dummy. */
	get varebokUrl() {
		return (process.env.VAREBOK_URL ?? 'https://varebok.no').replace(/\/+$/, '');
	},
	get varebokApiKey() {
		return process.env.VAREBOK_API_KEY?.trim() ?? '';
	},
	/** Postkassa: adressen og nøkkelen `pk_api_…` (Postkassas /innstillinger/api). */
	get postkassaUrl() {
		return (process.env.POSTKASSA_URL ?? 'https://postkassa.krto.no').replace(/\/+$/, '');
	},
	get postkassaApiKey() {
		return process.env.POSTKASSA_API_KEY?.trim() ?? '';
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
	// CREDENTIAL_ENC_KEY er valgfri og sjekkes ikke her: en ugyldig nøkkel stopper bare lagringen på
	// innstillingssiden (`nokkelStatus()`), så tavla og Railway-reserven virker likevel.
	for (const [navn, url] of [
		['VAREBOK_URL', config.varebokUrl],
		['POSTKASSA_URL', config.postkassaUrl]
	])
		if (!/^https:\/\/[^/]+$/.test(url)) problems.push(`${navn} må være https uten sti`);
	return problems;
}
