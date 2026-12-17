import { hentTavle } from '#lib/server/tavle.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	return { tavle: await hentTavle() };
};
