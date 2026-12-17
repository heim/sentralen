import { config } from '#lib/server/config.ts';
import { db } from '#lib/server/db.ts';
import type { RequestHandler } from './$types';

const headers = { 'content-type': 'application/json', 'cache-control': 'no-store' };

export const GET: RequestHandler = async () => {
	try {
		await db()`select 1`;
		return new Response(JSON.stringify({ status: 'ok', versjon: config.version }), { headers });
	} catch {
		return new Response(JSON.stringify({ status: 'feil' }), { status: 503, headers });
	}
};
