-- Nattlige bilder av lagerverdien fra Varebok (`npm run bilde`, cron på Railway). Én rad per dag i
-- Oslo; et nytt bilde samme dag skriver over. Det eneste Sentralen lagrer om butikken selv.

create table lagerverdi_bilder (
	dato date primary key,
	verdi_nok integer not null,
	produkter integer not null,
	tatt timestamptz not null default now()
);
