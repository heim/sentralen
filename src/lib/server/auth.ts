import { createHash, timingSafeEqual } from 'node:crypto';
import { errorCode } from '@kreativtorke/common/logg';
import { createSessions, type Sessions } from '@kreativtorke/common/okter';
import { createPasskeys, type Passkeys } from '@kreativtorke/common/passkey';
import { config } from './config.ts';
import { db, type Sql } from './db.ts';
import { log } from './log.ts';

/**
 * Innlogging med passkey for eieren, som er eneste bruker (@kreativtorke/common/passkey og okter).
 * Første passkey registreres med engangsnøkkelen (SENTRALEN_SETUP_TOKEN) så lenge ingen passkey
 * finnes. Mistet passkey: slett radene i `passkeys` på Railway og bruk engangsnøkkelen igjen.
 */

export const SESSION_COOKIE = 'sentralen_okt';

const sha256 = (s: string) => createHash('sha256').update(s).digest();

/** Én linje per hendelse fra modulene, bare koder og id-er. */
function auditLine(event: object) {
	const { code, via } = event as Record<string, unknown>;
	log.info(`[innlogging] ${String(code)}${via ? ` via ${String(via)}` : ''}`);
}

/** Enkel grense per IP i minnet: høyst 20 innloggingsforsøk per minutt. */
const attempts = new Map<string, { count: number; reset: number }>();
export function allowAttempt(key: string, now = Date.now()): boolean {
	const entry = attempts.get(key);
	if (!entry || entry.reset <= now) {
		attempts.set(key, { count: 1, reset: now + 60_000 });
		if (attempts.size > 10_000) attempts.clear();
		return true;
	}
	entry.count += 1;
	return entry.count <= 20;
}

const exists = async (userId: string) =>
	(await db()`select 1 from users where id = ${userId}::uuid`).length > 0;

let passkeys: Passkeys | undefined;
let sessions: Sessions | undefined;

export function auth(): { passkeys: Passkeys; sessions: Sessions } {
	const origin = config.origin;
	passkeys ??= createPasskeys({
		sql: db,
		rpName: 'Sentralen',
		rpID: new URL(origin).hostname,
		origins: [origin],
		tables: { passkeys: 'passkeys', challenges: 'passkey_challenges' },
		maxPasskeys: 10,
		challengeTtlSeconds: 300,
		prf: false,
		reauthRefs: [],
		isActive: exists,
		audit: async (_tx, event) => auditLine(event),
		notify: async () => {},
		rateLimit: async (_code, context) =>
			allowAttempt(String((context as { ip?: string } | undefined)?.ip ?? 'ukjent')),
		onError: (code) => log.warn(`[innlogging] ${code}`)
	});
	sessions ??= createSessions({
		sql: db,
		table: 'sessions',
		ttlDays: 30,
		cookieName: SESSION_COOKIE,
		isActive: exists,
		audit: async (_tx, event) => auditLine(event)
	});
	return { passkeys, sessions };
}

/** Eierens rad. Sentralen har bare én; den lages første gang, og e-posten følger SENTRALEN_OWNER_EMAIL. */
export async function ownerId(sql: Sql = db()): Promise<string> {
	const email = config.ownerEmail || 'eier@localhost';
	const [existing] = await sql<{ id: string; email: string }[]>`
		select id, email from users order by created_at limit 1
	`;
	if (!existing) {
		const [row] = await sql<{ id: string }[]>`
			insert into users (email) values (${email})
			on conflict (email) do update set email = excluded.email
			returning id
		`;
		return row.id;
	}
	if (existing.email !== email)
		await sql`update users set email = ${email} where id = ${existing.id}`;
	return existing.id;
}

export async function passkeyCount(sql: Sql = db()): Promise<number> {
	const [row] = await sql<{ n: number }[]>`select count(*)::int as n from passkeys`;
	return row.n;
}

/** Engangsnøkkelen gjelder bare før første passkey. */
export async function setupAllowed(token: unknown): Promise<boolean> {
	const expected = config.setupToken;
	if (!expected || typeof token !== 'string' || !token) return false;
	if (!timingSafeEqual(sha256(token), sha256(expected))) return false;
	return (await passkeyCount()) === 0;
}

/** Brukeren bak øktcookien, eller null (også når databasen er nede). */
export async function sessionUser(token: string | undefined): Promise<string | null> {
	if (!token) return null;
	try {
		return await auth().sessions.lookup(token);
	} catch (e) {
		log.warn(`[innlogging] oppslag feilet (${errorCode(e)})`);
		return null;
	}
}
