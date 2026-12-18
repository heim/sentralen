import { kontoSide } from '#lib/server/innstillinger.ts';
import type { PageServerLoad } from './$types';

/** Kontoen: eieren og passkeyene. */
export const load: PageServerLoad = async () => ({ konto: await kontoSide() });
