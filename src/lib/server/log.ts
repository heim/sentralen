import { createLogger, createRedactor } from '@kreativtorke/common/logg';

/**
 * Driftsloggen. Bare id-er og korte koder; adresser og tokens skjules av common/logg. Ingen annen
 * serverkode skriver til console.
 */
export const log = createLogger({
	redactor: createRedactor({ tokenPrefixes: ['rk_', 'pk_api_'] }),
	secretPaths: []
});
