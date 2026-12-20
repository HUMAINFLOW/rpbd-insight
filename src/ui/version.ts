/** Versionskennung der Oberfläche (muss package.json entsprechen; durch tests/app/ui.test.ts geprüft). */
export const APP_VERSION = '1.0.0-rc.1';
/** Freigabekandidat: wird in der Methode als solcher gekennzeichnet; entfällt mit der endgültigen Version 1.0.0. */
export const IS_RELEASE_CANDIDATE = /-rc\.\d+$/.test(APP_VERSION);
