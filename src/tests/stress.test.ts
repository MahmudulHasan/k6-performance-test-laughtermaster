/**
 * Stress test: steps up to 4x normal traffic.
 * Answers: how does latency/error rate degrade above normal load, and does it recover?
 *   k6 run src/tests/stress.test.ts
 */
import type { Options } from 'k6/options';
import { guardProduction } from '../config/env.ts';
import { baseThresholds } from '../config/thresholds.ts';
import { STRESS_STAGES, scenariosFor } from '../config/profiles.ts';
import { summaryHandler } from '../lib/summary.ts';

export * from './_workload.ts';

guardProduction('stress');

export const options: Options = {
  scenarios: scenariosFor(STRESS_STAGES),
  thresholds: baseThresholds({ strict: false }),
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export const handleSummary = summaryHandler('stress');
