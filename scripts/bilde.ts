// Det nattlige bildet av lagerverdien: henter dagens lagerverdi fra Varebok og lagrer den i
// lagerverdi_bilder (src/lib/server/lagerverdi.ts). Kjøres av en cron-tjeneste på Railway med
// `npm run bilde`, rett før midnatt i Oslo. Skriver aldri beløpet til loggen.
import { errorCode } from '@kreativtorke/common/logg';
import { closeDb } from '#lib/server/db.ts';
import { nattligBilde } from '#lib/server/lagerverdi.ts';
import { log } from '#lib/server/log.ts';

try {
	const bilde = await nattligBilde();
	log.info(`[bilde] lagerverdien for ${bilde.dato} er lagret`);
} catch (e) {
	log.warn(`[bilde] feilet (${errorCode(e)})`);
	process.exitCode = 1;
} finally {
	await closeDb();
}
