import postgres from 'postgres';
import { config } from './config.ts';

export type Sql = postgres.Sql;

let instance: Sql | undefined;

/** Delt tilkoblingspool. Opprettes ved første bruk. */
export function db(): Sql {
	instance ??= postgres(config.databaseUrl, {
		max: 5,
		onnotice: () => {},
		transform: { undefined: null }
	});
	return instance;
}

export async function closeDb() {
	await instance?.end({ timeout: 5 });
	instance = undefined;
}
