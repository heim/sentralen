import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { db } from '#lib/server/db.ts';

/** Tom database med alle migreringene. Testene deler én database og kjøres etter hverandre. */
export async function resetDb() {
	const sql = db();
	await sql`drop schema public cascade`;
	await sql`create schema public`;
	const dir = join(import.meta.dirname, '..', 'migrations');
	for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
		await sql.unsafe(await readFile(join(dir, file), 'utf8'));
	}
}
