/**
 * Soak test: normal traffic for SOAK_DURATION (default 1h).
 * Answers: do latency or errors drift over time (leaks, DB connection exhaustion, quotas)?
 *   k6 run src/tests/soak.test.ts
 */
import type { Options } from 'k6/options';
import { guardProduction } from '../config/env.ts';
import { baseThresholds } from '../config/thresholds.ts';
import { soakStages, scenariosFor } from '../config/profiles.ts';
import { summaryHandler } from '../lib/summary.ts';

export * from './_workload.ts';

guardProduction('soak');

export const options: Options = {
  scenarios: scenariosFor(soakStages()),
  thresholds: baseThresholds({ strict: true }),
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export const handleSummary = summaryHandler('soak');
