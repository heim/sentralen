import { describe, expect, test } from 'vitest';
import { render } from 'svelte/server';
import Page from '../../src/routes/+page.svelte';
import { dummyKilder } from '#lib/server/kilder/dummy.ts';
import { maanedsplasser, type Flis, type FlisId, type Tavle } from '#lib/tavle.ts';

const HENTET = '2026-12-18T06:22:00.000Z';

/** En tavle med dummy-tallene, der Varebok og Postkassa regnes som koblet til. */
async function tavle(endre: (t: Tavle) => void = () => {}): Promise<Tavle> {
	const k = dummyKilder();
	const ok = <K extends FlisId>(id: K, kilde: Flis['kilde'], data: unknown, dummy = false) =>
		({ id, ok: true, data, kilde, hentet: HENTET, dummy }) as Flis<K>;
	const t: Tavle = {
		fliser: {
			utsolgt: ok('utsolgt', 'Varebok', await k.varebok.utsolgt()),
			paavei: ok('paavei', 'Varebok', await k.varebok.paaVei()),
			planlagt: ok('planlagt', 'Varebok', await k.varebok.planlagt()),
			lager: ok('lager', 'Varebok', await k.varebok.lager()),
			salg: ok('salg', 'Shopify', await k.shopify.salg(), true),
			kunder: ok('kunder', 'Shopify', await k.shopify.kunder(), true),
			angrerett: ok('angrerett', 'Shopify', await k.shopify.angrerett(), true)
		},
		status: { postkassaUbesvart: 7, varebokPaaVei: 1, broaIkkeBokfort: null },
		dummy: true,
		ikkeKoblet: ['Shopify', 'Broa'],
		hentet: HENTET
	};
	endre(t);
	return t;
}

function side(t: Tavle) {
	return render(Page, { props: { data: { tavle: t }, params: {} } as never }).body;
}

/** Teksten i én flis, uten tagger. */
function flis(html: string, id: FlisId) {
	const start = html.indexOf(`aria-labelledby="t-${id}"`);
	const slutt = html.indexOf('</section>', start);
	return tekst(html.slice(start, slutt));
}

/** Teksten i toppen (brikkene). */
function topp(html: string) {
	return tekst(html.slice(html.indexOf('<header'), html.indexOf('</header>')));
}

function tekst(html: string) {
	return html
		.replace(/<!--.*?-->/g, '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

describe('AC-1: tomme lister får en tekst', () => {
	test('AC-1: ingen utsolgte varer, ingenting på vei inn og ingen planlagte innkjøp', async () => {
		const html = side(
			await tavle((t) => {
				const f = t.fliser;
				if (f.utsolgt.ok) f.utsolgt.data = { antall: 0, varer: [] };
				if (f.paavei.ok) f.paavei.data = { sum: 0, ordrer: [], iRute: true };
				if (f.planlagt.ok) f.planlagt.data = { sum: 0, utkast: [], fraktAvklart: true };
			})
		);
		expect(flis(html, 'utsolgt')).toContain('Ingen utsolgte varer selger nå.');
		expect(flis(html, 'utsolgt')).not.toContain('Solgt 3 mnd');
		expect(flis(html, 'paavei')).toContain('Ingenting på vei inn.');
		expect(flis(html, 'paavei')).not.toContain('I rute');
		expect(flis(html, 'planlagt')).toContain('Ingen planlagte innkjøp.');
		expect(flis(html, 'planlagt')).not.toContain('0 utkast');
	});
});

describe('AC-2: en flis der kilden ikke svarte', () => {
	test('AC-2: sier når det ble prøvd, ikke «hentet», og har «Prøv igjen»', async () => {
		const html = side(
			await tavle((t) => {
				t.fliser.lager = { id: 'lager', ok: false, kilde: 'Varebok', hentet: HENTET, dummy: false };
			})
		);
		const lager = flis(html, 'lager');
		expect(lager).toContain('Varebok svarte ikke.');
		expect(lager).toContain('Prøv igjen');
		expect(lager).toContain('prøvd 07:22');
		expect(lager).not.toContain('hentet');
		expect(flis(html, 'utsolgt')).toContain('hentet 07:22');
	});
});

describe('AC-3: tallene i toppen forsvinner ikke stille', () => {
	test('AC-3: koblet til, men svarer ikke, gir «svarer ikke»', async () => {
		const html = topp(
			side(
				await tavle((t) => {
					t.status = { postkassaUbesvart: null, varebokPaaVei: null, broaIkkeBokfort: null };
				})
			)
		);
		expect(html).toContain('Postkassa · svarer ikke');
		expect(html).toContain('Varebok · svarer ikke');
	});

	test('AC-3: ikke koblet til gir ingen brikke', async () => {
		const html = topp(
			side(
				await tavle((t) => {
					t.status = { postkassaUbesvart: null, varebokPaaVei: null, broaIkkeBokfort: null };
					t.ikkeKoblet = ['Varebok', 'Shopify', 'Postkassa', 'Broa'];
				})
			)
		);
		expect(html).not.toContain('Postkassa ·');
		expect(html).not.toContain('Varebok ·');
	});
});

describe('AC-4: lagerverdigrafen viser tiden riktig', () => {
	test('AC-4: måneder uten tall holder plassen sin', () => {
		const p = maanedsplasser([
			{ maaned: 'jan', verdi: 400_000 },
			{ maaned: 'okt', verdi: 410_000 },
			{ maaned: 'nov', verdi: 425_000 },
			{ maaned: 'des', verdi: 440_000 }
		]);
		expect(p.etiketter).toEqual([
			'jan',
			'feb',
			'mar',
			'apr',
			'mai',
			'jun',
			'jul',
			'aug',
			'sep',
			'okt',
			'nov',
			'des'
		]);
		expect(p.verdier).toEqual([
			400_000,
			null,
			null,
			null,
			null,
			null,
			null,
			null,
			null,
			410_000,
			425_000,
			440_000
		]);
	});

	test('AC-4: over årsskiftet slutter tolv plasser på denne måneden', () => {
		const p = maanedsplasser([
			{ maaned: 'nov', verdi: 1 },
			{ maaned: 'feb', verdi: 2 }
		]);
		expect(p.etiketter[0]).toBe('mar');
		expect(p.etiketter.at(-1)).toBe('feb');
		expect(p.verdier.at(-4)).toBe(1);
		expect(p.verdier.at(-1)).toBe(2);
	});

	test('AC-4: uten tall for forrige måned står det ingen endring, og spennet vises', async () => {
		const html = side(
			await tavle((t) => {
				if (t.fliser.lager.ok)
					t.fliser.lager.data = {
						verdi: 440_000,
						verdiForrigeMaaned: null,
						perMaaned: [
							{ maaned: 'okt', verdi: 410_000 },
							{ maaned: 'des', verdi: 440_000 }
						]
					};
			})
		);
		const lager = flis(html, 'lager');
		expect(lager).not.toContain('siste måned');
		expect(lager).toContain('lavest 410\u00a0000\u00a0kr');
		expect(lager).toContain('høyest 440\u00a0000\u00a0kr');
	});
});

describe('AC-5: teksten i flisene kan merkes', () => {
	test('AC-5: bare grepet er dragbart, ikke hele flisen', async () => {
		const html = side(await tavle());
		expect(html).not.toMatch(/<section[^>]*draggable/);
		expect(
			html.match(/class="grep"[^>]*draggable="true"|draggable="true"[^>]*class="grep"/g)
		).toHaveLength(7);
	});
});

describe('AC-6: «på vei» står på egen linje i utsolgt-tabellen', () => {
	test('AC-6: dagene og «på vei» er to elementer, så kolonnen ikke brekker midt i', async () => {
		const html = side(await tavle());
		expect(html).toMatch(/36 d<\/span>\s*(<!---->)?\s*<span class="paavei[^"]*">på vei<\/span>/);
	});
});
