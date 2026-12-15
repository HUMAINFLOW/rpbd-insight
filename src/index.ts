/** Öffentliche API des Research Core (AP01). */
export * from './domain/codes';
export * from './domain/types';
export { validateProject, assertValidProject, ProjectValidationError, isValidYear, MAX_AMOUNT_CENTS } from './domain/validate';
export type { ProjectViolation } from './domain/validate';
export * as R from './math/rational';
export { analyze, intervalDelta, classify, validateOptions, DEFAULT_OPTIONS, DEFAULT_EPSILON, QUANTILE_MIN_N } from './engine/analyze';
export type { IntervalDeltaResult } from './engine/analyze';
export { fixedCohort } from './engine/cohort';
export type { CohortResult, CohortYear, CohortDelta } from './engine/cohort';
export { analyzeAggregates, checkAggregate, feasibleMeanRange } from './engine/aggregate';
export type { AggregateInput, AggregateGroupResult } from './engine/aggregate';
export { importFile, commitImport } from './import/pipeline';
export type { ImportOptions, ImportPreview, CommitResult } from './import/pipeline';
export { LIMITS } from './import/base';
export type { NumberLocale } from './import/values';
export { PRIVACY_POLICY_ID } from './privacy/types';
export type { PrivacySafeResult } from './privacy/types';
