-- Innstillingene for kildene (/innstillinger): adressen og den krypterte nøkkelen for Varebok og
-- Postkassa, ett felt om gangen. Nøkkelen er kryptert med CREDENTIAL_ENC_KEY (src/lib/server/hemmelig.ts);
-- klarteksten står aldri her. Uten rad brukes Railway-variablene.

create table kilde_innstillinger (
	kilde text primary key check (kilde in ('varebok', 'postkassa')),
	url text,
	nokkel_kryptert bytea,
	oppdatert timestamptz not null default now(),
	check (url is not null or nokkel_kryptert is not null)
);
