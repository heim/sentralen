# Sentralen

Driftstavla for Synthshop: én side, bare for eieren, med fliser for det som trenger oppmerksomhet –
utsolgte varer som selger, varer på vei inn, planlagte innkjøp, salg, kunder, lagerverdi og
angrerettrisiko – pluss tallene fra Postkassa, Varebok og Broa øverst.

**Versjon 0.5:** hele tavla med dummy-data og innlogging med passkey. Ingen kall til andre tjenester.

## Stack

SvelteKit 3 + Svelte 5 + Postgres (postgres.js) på Railway med adapter-node. Innlogging og økter
fra `@kreativtorke/common` (`passkey`, `okter`), logging fra `common/logg`.

## Struktur

| Hvor                      | Hva                                                                               |
| ------------------------- | --------------------------------------------------------------------------------- |
| `src/lib/tavle.ts`        | Formen på tavla, formatering og rekkefølgen på flisene                            |
| `src/lib/server/tavle.ts` | `hentTavle()`: henter alle flisene samtidig; en kilde som feiler, gir én tom flis |
| `src/lib/server/kilder/`  | Grensesnittene mot Varebok, Shopify og driftsstatusen, og dummy-kildene           |
| `src/lib/server/auth.ts`  | Passkey og økter for eieren, engangsnøkkelen for første passkey                   |
| `src/routes/`             | Tavla (`/`), `/logg-inn`, `/oppsett`, `/logg-ut`, `/health`                       |
| `migrations/`             | SQL-migreringene                                                                  |

Rekkefølgen på flisene lagres i nettleseren (`localStorage`). Flisene kan dras, eller flyttes med
pilknappene (tastatur og mobil).

## Innlogging

Bare eieren logger inn, bare med passkey. Første passkey lages på `/oppsett` med engangsnøkkelen i
`SENTRALEN_SETUP_TOKEN`; den virker bare så lenge ingen passkey finnes. Mistet passkey: slett radene
i `passkeys` og `sessions` på Railway og bruk `/oppsett` igjen.

## Miljøvariabler

| Navn                    | Hva                                                            |
| ----------------------- | -------------------------------------------------------------- |
| `DATABASE_URL`          | Postgres                                                       |
| `SENTRALEN_ORIGIN`      | `https://sentralen.krto.no`. Passkeyene bindes til vertsnavnet |
| `SENTRALEN_OWNER_EMAIL` | Eierens e-post, navnet på passkeyen                            |
| `SENTRALEN_SETUP_TOKEN` | Engangsnøkkelen for første passkey (minst 24 tegn)             |

## Drift

Railway-prosjektet `sentralen`: tjenesten `sentralen` (fra `main`, `railway.json`) og Postgres.
Migreringene kjøres før hver deploy (`preDeployCommand`). Tjenesten sover når ingen bruker den
(`sleepApplication`), så den koster nesten ingenting. Helsesjekk på `/health`.

## Lokalt

```sh
cp .env.example .env
npm install
npm run migrate
npm run dev
```
