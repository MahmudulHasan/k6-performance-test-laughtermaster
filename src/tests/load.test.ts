/**
 * Load test: expected average traffic (BASE_RATE iterations/s) for ~13 minutes.
 * Answers: does the system meet its SLOs under normal load?
 *   k6 run src/tests/load.test.ts
 */
import type { Options } from 'k6/options';
import { guardProduction } from '../config/env.ts';
import { baseThresholds } from '../config/thresholds.ts';
import { LOAD_STAGES, scenariosFor } from '../config/profiles.ts';
import { summaryHandler } from '../lib/summary.ts';

export * from './_workload.ts';

guardProduction('load');

export const options: Options = {
  scenarios: scenariosFor(LOAD_STAGES),
  thresholds: baseThresholds({ strict: true }),
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export const handleSummary = summaryHandler('load');
