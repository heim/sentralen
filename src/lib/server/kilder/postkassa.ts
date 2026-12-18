import { krev, type Henter } from './http.ts';

/**
 * Postkassa: tallene fra `/api/v1/status` (nøkkel `pk_api_…`, lages på Postkassas
 * /innstillinger/api). Tavla viser de ubesvarte kundesamtalene i toppen.
 */
export interface PostkassaKilde {
	ubesvarte(): Promise<number>;
}

export function postkassaKilde(hent: Henter): PostkassaKilde {
	return {
		async ubesvarte() {
			const s = await hent<{ ubesvarte: number }>('/api/v1/status');
			krev(s && typeof s.ubesvarte === 'number', 'Postkassa');
			return s.ubesvarte;
		}
	};
}
