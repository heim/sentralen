import type {
	Angrerett,
	KildeNavn,
	Kunder,
	Lager,
	PaaVei,
	Planlagt,
	Salg,
	Status,
	Utsolgt
} from '#lib/tavle.ts';

/**
 * Kildene tavla henter fra. Varebok (`varebok.ts`) og Postkassa (`postkassa.ts`) er ekte klienter
 * med falske tjenester for test (`falsk.ts`); Shopify og Broa er bare dummy (`dummy.ts`) til de har
 * lese-API-er. `oppsett.ts` velger ekte eller dummy etter hvilke nøkler som er satt.
 */
export interface Varebok {
	utsolgt(): Promise<Utsolgt>;
	paaVei(): Promise<PaaVei>;
	planlagt(): Promise<Planlagt>;
	lager(): Promise<Lager>;
}

export interface Shopify {
	salg(): Promise<Salg>;
	kunder(): Promise<Kunder>;
	angrerett(): Promise<Angrerett>;
}

export interface Driftsstatus {
	status(): Promise<Status>;
}

export interface Kilder {
	varebok: Varebok;
	shopify: Shopify;
	status: Driftsstatus;
	/** Kildene som viser dummy-data. Flisene deres merkes, og banneret øverst nevner dem. */
	ikkeKoblet: KildeNavn[];
}
