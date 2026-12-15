/**
 * Typgrenze für die Kommunikationssicht (Spez. §7.2, §9.1; Policy v1 P-09).
 * In AP01 nur der Typ: Es gibt bewusst noch KEINE Funktion, die ein PrivacySafeResult erzeugt.
 * Der Privacy-Filter (einzige Quelle dieses Typs) folgt in AP04.
 * Berichte, Präsentation und Prompt-Export dürfen ausschließlich diesen Typ annehmen
 * (durch tests/unit/architecture.test.ts abgesichert).
 */
declare const PRIVACY_SAFE: unique symbol;

export const PRIVACY_POLICY_ID = 'PRIV-POLICY-1.1' as const;

export interface PrivacySafeResult {
  readonly [PRIVACY_SAFE]: true;
  readonly policyId: typeof PRIVACY_POLICY_ID;
}
