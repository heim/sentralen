import { oversikt } from '#lib/server/innstillinger.ts';
import type { PageServerLoad } from './$types';

/** Oversikten: én statusrad per kilde, krypteringsnøkkelen, det nattlige bildet og kontoen. */
export const load: PageServerLoad = async () => ({ rader: await oversikt() });
