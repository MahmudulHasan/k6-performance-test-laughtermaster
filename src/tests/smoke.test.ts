/**
 * Smoke test: minimal load to verify the scripts and that every endpoint meets its contract.
 * Run before any heavier test, and on every change to the scripts.
 *   k6 run src/tests/smoke.test.ts
 */
import type { Options } from 'k6/options';
import { baseThresholds } from '../config/thresholds.ts';
import { smokeScenarios } from '../config/profiles.ts';
import { summaryHandler } from '../lib/summary.ts';

export * from './_workload.ts';

export const options: Options = {
  scenarios: smokeScenarios(),
  // Smoke = functional gate: every check must pass. Latency budgets are relaxed (2x) because
  // a handful of samples, often hitting cold serverless functions, makes p95/p99 meaningless.
  thresholds: { ...baseThresholds({ strict: false }), checks: ['rate==1.0'] },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export const handleSummary = summaryHandler('smoke');
