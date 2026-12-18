# Status

## Bygget (0.5, 17.12.2026)

- Tavla med alle sju flisene fra specen, dummy-data, dra-og-slipp og piltaster for rekkefølgen.
- Innlogging med passkey (common/passkey og okter), første passkey med engangsnøkkel.
- `/health` (K5), migreringer, CI, Railway med sovende tjeneste.

## Bygget (0.6, 18.12.2026)

- Klient mot Varebok `/api/v1` (utsolgt og selger, på vei inn, planlagte utkast, lagerverdi og
  historikk) og Postkassa `/api/v1/status`, med falske tjenester i `kilder/falsk.ts` (K12).
- Cache på 10 minutter per adresse i `kilder/http.ts`; samtidige kall deler svar, feil caches ikke.
- Nattlig bilde av lagerverdien (`lagerverdi_bilder`, `npm run bilde`). Grafen bruker bildet der det
  finnes og Vareboks baklengs regnede historikk ellers.

## Bygget (0.7, 18.12.2026)

- `/innstillinger` som i Varebok og Postkassa: Oversikt, Varebok, Postkassa og Konto. Adressen og
  nøkkelen lagres ett felt om gangen i `kilde_innstillinger`, nøkkelen kryptert med
  `CREDENTIAL_ENC_KEY` (common/krypto). «Test tilkoblingen» sier bare om kilden svarer.

## Beslutninger

- En nøkkel lagt inn på /innstillinger går foran Railway-variabelen. Tavla lager kildene på nytt
  når innstillingene endres (`oppsettVersjon`), uten ny deploy.

- Dummy-data merkes tydelig: gult banner øverst som nevner kildene, og «dummy» på hver flis.
- En kilde er ekte når nøkkelen er satt, ellers dummy (`kilder/oppsett.ts`). Tallene i toppen vises
  bare når de er ekte.
- Under vitest nekter klienten å kalle nettet (`nettet` i `kilder/http.ts`).
- En kilde som feiler, gir en tom flis med beskjed – aldri en feil på hele tavla.

## Neste steg

1. Legg inn nøklene på /innstillinger, og sett opp cron-tjenesten for bildet (`railway.bilde.json`).
2. Shopify: egen app/token med bare lesetilgang (ordrer, kunder, produkter, lager, rapporter).
3. Broa: `/api/v1/status` med samme nøkkelmønster som Varebok, så klienten her.
