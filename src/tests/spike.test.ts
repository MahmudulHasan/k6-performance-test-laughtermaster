/**
 * Spike test: sudden 8x surge (a joke going viral), then back to normal.
 * Answers: does the system (and Vercel cold starts) survive bursts and recover quickly?
 *   k6 run src/tests/spike.test.ts
 */
import type { Options } from 'k6/options';
import { guardProduction } from '../config/env.ts';
import { baseThresholds } from '../config/thresholds.ts';
import { SPIKE_STAGES, scenariosFor } from '../config/profiles.ts';
import { summaryHandler } from '../lib/summary.ts';

export * from './_workload.ts';

guardProduction('spike');

export const options: Options = {
  scenarios: scenariosFor(SPIKE_STAGES),
  thresholds: baseThresholds({ strict: false }),
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export const handleSummary = summaryHandler('spike');
