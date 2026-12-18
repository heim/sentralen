# Agent-hints

- Postgres lokalt: databasene `sentralen` og `sentralen_test` (bruker og passord `sentralen`).
  Testene bruker `TEST_DATABASE_URL` eller `sentralen_test`.
- `npm run verify`, så `npm run build`.
- Start med testdata: `npm run build && npm run migrate && npm start` (variablene i `.env`).
- Innlogget skjermbilde: sett inn en økt for hånd,
  `insert into sessions (token_hash, user_id, expires_at) select sha256('token'), id, now() + interval '1 day' from users`,
  og send cookien `sentralen_okt=token`.
- Tavla med Varebok og Postkassa lokalt uten nettet: kjør de falske tjenestene
  (`src/lib/server/kilder/falsk.ts`) bak en liten `node:http`-server og pek `VAREBOK_URL` og
  `POSTKASSA_URL` dit, med nøklene `VAREBOK_NOKKEL` og `POSTKASSA_NOKKEL` fra samme fil.
