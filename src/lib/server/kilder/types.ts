import type {
	Angrerett,
	Kunder,
	Lager,
	PaaVei,
	Planlagt,
	Salg,
	Status,
	Utsolgt
} from '#lib/tavle.ts';

/**
 * Kildene tavla henter fra. I 0.5 finnes bare dummy-kildene (`dummy.ts`). De ekte klientene
 * (Varebok /api/v1, Shopify Admin, Postkassa og Broa) kommer bak de samme grensesnittene, hver med
 * en falsk tjeneste for test ved siden av.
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
	/** Er dette dummy-data? Vises øverst på tavla. */
	dummy: boolean;
}
