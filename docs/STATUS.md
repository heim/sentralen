# Status

## Bygget (0.5, 17.12.2026)

- Tavla med alle sju flisene fra specen, dummy-data, dra-og-slipp og piltaster for rekkefølgen.
- Innlogging med passkey (common/passkey og okter), første passkey med engangsnøkkel.
- `/health` (K5), migreringer, CI, Railway med sovende tjeneste.

## Beslutninger

- Dummy-data merkes tydelig: gult banner øverst og «dummy» på hver flis.
- Kildene er grensesnitt (`kilder/types.ts`); `hentTavle` bytter fra dummy til ekte klienter ett sted.
- En kilde som feiler, gir en tom flis med beskjed – aldri en feil på hele tavla.

## Neste steg (krever endringer i andre tjenester)

1. Varebok: `utsolgt-og-selger`, `lagerverdi`, `lagerverdi/historikk` i `/api/v1`, og filter for
   planlagte utkast på `innkjopsordrer`. Lesenøkkel til Sentralen.
2. Shopify: egen app/token med bare lesetilgang (ordrer, kunder, produkter, lager, rapporter).
3. Postkassa og Broa: `/api/v1/status` med samme nøkkelmønster som Varebok.
4. I Sentralen: klientene med falske tjenester, 10 minutters cache, nattlig bilde (Railway cron).
