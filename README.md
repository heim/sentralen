# Sentralen

Driftstavla for Synthshop: én side, bare for eieren, med fliser for det som trenger oppmerksomhet –
utsolgte varer som selger, varer på vei inn, planlagte innkjøp, salg, kunder, lagerverdi og
angrerettrisiko – pluss tallene fra Postkassa, Varebok og Broa øverst.

**Versjon 0.6:** Varebok-flisene og Postkassa-tallet i toppen er ekte når nøklene er satt; Shopify og
Broa viser fortsatt dummy-data, tydelig merket. Svarene caches i 10 minutter, og et nattlig bilde
lagrer lagerverdien.

## Stack

SvelteKit 3 + Svelte 5 + Postgres (postgres.js) på Railway med adapter-node. Innlogging og økter
fra `@kreativtorke/common` (`passkey`, `okter`), logging fra `common/logg`.

## Struktur

| Hvor                           | Hva                                                                                |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `src/lib/tavle.ts`             | Formen på tavla, formatering og rekkefølgen på flisene                             |
| `src/lib/server/tavle.ts`      | `hentTavle()`: henter alle flisene samtidig; en kilde som feiler, gir én tom flis  |
| `src/lib/server/kilder/`       | Klientene mot Varebok og Postkassa (med falske tjenester), cachen og dummy-kildene |
| `src/lib/server/lagerverdi.ts` | Det nattlige bildet av lagerverdien og månedsgrafen                                |
| `scripts/bilde.ts`             | `npm run bilde`: tar det nattlige bildet (cron på Railway)                         |
| `src/lib/server/auth.ts`       | Passkey og økter for eieren, engangsnøkkelen for første passkey                    |
| `src/routes/`                  | Tavla (`/`), `/logg-inn`, `/oppsett`, `/logg-ut`, `/health`                        |
| `migrations/`                  | SQL-migreringene                                                                   |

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
| `CREDENTIAL_ENC_KEY`    | 32 byte i base64. Krypterer nøklene lagt inn på /innstillinger |
| `VAREBOK_API_KEY`       | Reserve når ingen nøkkel er lagt inn på /innstillinger         |
| `VAREBOK_URL`           | Standard `https://varebok.no`                                  |
| `POSTKASSA_API_KEY`     | Reserve, som `VAREBOK_API_KEY`                                 |
| `POSTKASSA_URL`         | Standard `https://postkassa.krto.no`                           |

## Drift

Railway-prosjektet `sentralen`: tjenesten `sentralen` (fra `main`, `railway.json`) og Postgres.
Migreringene kjøres før hver deploy (`preDeployCommand`). Det nattlige bildet tas av en egen
cron-tjeneste fra samme repo med konfigurasjonen `railway.bilde.json` (Settings → Config-as-code
→ `/railway.bilde.json`): `npm run bilde` kl. 21.55 UTC hver dag, uten helsesjekk. Den trenger
`DATABASE_URL` og `VAREBOK_API_KEY`. Tjenesten sover når ingen bruker den
(`sleepApplication`), så den koster nesten ingenting. Helsesjekk på `/health`.

## Lokalt

```sh
cp .env.example .env
npm install
npm run migrate
npm run dev
```
