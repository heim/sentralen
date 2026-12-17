// Testene går mot en egen database, aldri mot den lokale utviklingsdatabasen.
process.env.DATABASE_URL =
	process.env.TEST_DATABASE_URL ?? 'postgres://sentralen:sentralen@localhost:5432/sentralen_test';
process.env.SENTRALEN_ORIGIN = 'http://localhost:5173';
process.env.SENTRALEN_OWNER_EMAIL = 'eier@example.com';
