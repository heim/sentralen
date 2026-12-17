// Kjører migrations/NNN_navn.sql i navnerekkefølge, hver i sin transaksjon. Kjøres som eier
// (DATABASE_URL), før appen starter (preDeployCommand på Railway).
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('[migrering] DATABASE_URL mangler');
	process.exit(1);
}
const dir = join(import.meta.dirname, '..', 'migrations');
const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
	await sql`create table if not exists schema_migrations (
		name text primary key,
		applied_at timestamptz not null default now()
	)`;
	const done = new Set((await sql`select name from schema_migrations`).map((r) => r.name));
	const files = (await readdir(dir)).filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f)).sort();
	for (const file of files) {
		if (done.has(file)) continue;
		const text = await readFile(join(dir, file), 'utf8');
		await sql.begin(async (tx) => {
			await tx.unsafe(text);
			await tx`insert into schema_migrations (name) values (${file})`;
		});
		console.log(`[migrering] ${file}`);
	}
	console.log('[migrering] ferdig');
} finally {
	await sql.end();
}
