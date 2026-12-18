import type { Kilder } from './types.ts';

/**
 * Dummy-data for 0.5. Utsolgt-lista, på vei inn og planlagte innkjøp er formet etter tallene i
 * specen (registeret 17.12.2026); resten er oppdiktede, men troverdige tall. Ingenting her kommer
 * fra en ekte tjeneste.
 */

const ukerOrdrer = [31, 28, 35, 33, 41, 38, 36, 44, 47, 52, 58, 49];
const lagerPerMaaned = [
	412_300, 398_900, 405_200, 421_800, 433_100, 418_600, 409_400, 426_900, 441_200, 452_700, 447_300,
	438_950
];
const maaneder = [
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
];

export function dummyKilder(): Kilder {
	return {
		ikkeKoblet: ['Varebok', 'Shopify', 'Postkassa', 'Broa'],
		varebok: {
			async utsolgt() {
				return {
					antall: 35,
					varer: [
						{
							sku: 'DUMMY-1',
							navn: 'Kabel 30 cm, 5 stk (svart)',
							merke: 'Befaco',
							solgt3mnd: 10,
							dagerSidenInnkjop: 36,
							paaVei: true
						},
						{
							sku: 'DUMMY-2',
							navn: 'Kabel 120 cm, 3 stk (blå)',
							merke: 'Befaco',
							solgt3mnd: 6,
							dagerSidenInnkjop: 36,
							paaVei: true
						},
						{
							sku: 'DUMMY-3',
							navn: 'CON',
							merke: 'Rides In The Storm',
							solgt3mnd: 4,
							dagerSidenInnkjop: 80,
							paaVei: false
						},
						{
							sku: 'DUMMY-4',
							navn: 'Workshop System – DIY-kit',
							merke: 'Music Thing Modular',
							solgt3mnd: 3,
							dagerSidenInnkjop: 29,
							paaVei: false
						},
						{
							sku: 'DUMMY-5',
							navn: 'Klang',
							merke: 'Elektrofon',
							solgt3mnd: 2,
							dagerSidenInnkjop: 361,
							paaVei: false
						},
						{
							sku: 'DUMMY-6',
							navn: 'Orbit 3',
							merke: 'Joranalogue',
							solgt3mnd: 1,
							dagerSidenInnkjop: 679,
							paaVei: false
						}
					]
				};
			},
			async paaVei() {
				return {
					sum: 30_926,
					iRute: true,
					ordrer: [
						{
							nummer: 'PO-2026-016',
							leverandor: 'Befaco',
							linjer: 15,
							ventet: '2026-12-23',
							frakt: 'DHL · underveis'
						}
					]
				};
			},
			async planlagt() {
				return {
					sum: 48_146,
					fraktAvklart: false,
					utkast: [
						{ nummer: 'UTKAST-1', leverandor: '4ms', maaned: 'januar 2027', sum: 35_320 },
						{
							nummer: 'UTKAST-2',
							leverandor: 'Signal Sounds (Vostok)',
							maaned: 'februar 2027',
							sum: 12_826
						}
					]
				};
			},
			async lager() {
				return {
					verdi: lagerPerMaaned[11],
					verdiForrigeMaaned: lagerPerMaaned[10],
					perMaaned: lagerPerMaaned.map((verdi, i) => ({ maaned: maaneder[i], verdi }))
				};
			}
		},
		shopify: {
			async salg() {
				return {
					brutto: 184_620,
					bruttoForrige: 162_310,
					ordrer: 203,
					ordrerForrige: 184,
					perUke: ukerOrdrer.map((ordrer, i) => ({ uke: 40 + i, ordrer }))
				};
			},
			async kunder() {
				return { nye: 118, tilbake: 74 };
			},
			async angrerett() {
				return { sum: 96_480, ordrer: 112, reeltTap: 7_850 };
			}
		},
		status: {
			async status() {
				return { postkassaUbesvart: 4, varebokPaaVei: 1, broaIkkeBokfort: 2 };
			}
		}
	};
}
