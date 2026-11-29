/**
 * Breakpoint test: ramps continuously to 20x normal traffic until thresholds abort the run.
 * Answers: at what throughput does the system break? Only run against an environment you own.
 *   k6 run src/tests/breakpoint.test.ts
 */
import type { Options } from 'k6/options';
import { guardProduction } from '../config/env.ts';
import { baseThresholds } from '../config/thresholds.ts';
import { BREAKPOINT_STAGES, scenariosFor } from '../config/profiles.ts';
import { summaryHandler } from '../lib/summary.ts';

export * from './_workload.ts';

guardProduction('breakpoint');

export const options: Options = {
  scenarios: scenariosFor(BREAKPOINT_STAGES),
  thresholds: baseThresholds({ strict: false }),
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export const handleSummary = summaryHandler('breakpoint');
