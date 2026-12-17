# AGENTS.md

Sentralen er driftstavla for Synthshop: én side med fliser som viser det viktigste fra Varebok,
Shopify, Postkassa og Broa. Specen er designet i claude.ai («Sentralen – driftstavla», med
arkitektur og teknisk vurdering). Les `README.md` og `docs/STATUS.md` før du gjør noe.

- Verifisering: `npm run verify` (svelte-check, prettier, vitest mot Postgres) og `npm run build`.
- Testdata: ingen seed. `resetDb` i `tests/helpers.ts`; bare `example.com`-adresser.
- Migreringer: `migrations/NNN_navn.sql`, kjøres i navnerekkefølge av `npm run migrate`.
- Sentralen eier ingen data selv, bare nattlige bilder (kommer). Alt annet hentes fra appene.
- Kildene (`src/lib/server/kilder/`) er grensesnitt. I 0.5 finnes bare dummy-kildene; en ekte
  klient får sin falske tjeneste for test ved siden av (K12).
- Ingen agent merger. Ingen nye nettverkskall uten at Andreas har sagt det.

Regelblokken fra `kreativtorke/agent-common` legges inn her når repoet står i `repos.txt`.
