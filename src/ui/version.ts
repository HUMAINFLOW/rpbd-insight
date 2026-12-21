/** Versionskennung der Oberfläche (muss package.json entsprechen; durch tests/app/ui.test.ts geprüft). */
export const APP_VERSION = '1.0.1';
/** Freigabekandidat (z. B. 1.0.0-rc.1): wird in der Methode als solcher gekennzeichnet. */
export const IS_RELEASE_CANDIDATE = /-rc\.\d+$/.test(APP_VERSION);
