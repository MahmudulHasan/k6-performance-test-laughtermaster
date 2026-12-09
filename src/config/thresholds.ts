import type { Options } from 'k6/options';
import { ENDPOINT } from '../lib/endpoints.ts';

type Thresholds = NonNullable<Options['thresholds']>;

/** Relaxed profiles (smoke, stress, spike, breakpoint) allow this multiple of the p95 budgets. */
const RELAXED_FACTOR = 3;

/**
 * Per-endpoint p95/p99 latency budgets (ms): roughly 1.4x the 2026-12-08 production load test
 * (BASE_RATE=5, 13 minutes, 0 errors). Re-baseline after big changes or from another location.
 */
const LATENCY_BUDGET: Record<string, { p95: number; p99: number }> = {
  [ENDPOINT.listJokes]: { p95: 700, p99: 1000 },
  [ENDPOINT.listUserJokes]: { p95: 700, p99: 1000 },
  [ENDPOINT.vote]: { p95: 500, p99: 800 },
  [ENDPOINT.authSession]: { p95: 500, p99: 800 },
  [ENDPOINT.authProviders]: { p95: 500, p99: 800 },
  [ENDPOINT.authCsrf]: { p95: 700, p99: 1000 },
  [ENDPOINT.shareCard]: { p95: 1600, p99: 2100 },
  [ENDPOINT.pageHome]: { p95: 1800, p99: 2400 },
  [ENDPOINT.pageJoke]: { p95: 1100, p99: 1600 },
  [ENDPOINT.pageProfile]: { p95: 1400, p99: 1800 },
};

/**
 * Base SLO thresholds shared by every profile.
 * `abortOnFail` with a delay stops clearly-broken runs early without reacting to warm-up noise.
 */
export function baseThresholds({ strict = true }: { strict?: boolean } = {}): Thresholds {
  const thresholds: Thresholds = {
    http_req_failed: [
      { threshold: strict ? 'rate<0.01' : 'rate<0.05', abortOnFail: true, delayAbortEval: '1m' },
    ],
    checks: [strict ? 'rate>0.99' : 'rate>0.95'],
    http_req_duration: [`p(95)<${strict ? 1100 : 1100 * RELAXED_FACTOR}`],
    // Custom metrics (see lib/metrics.ts)
    api_contract_errors: ['rate<0.01'],
    feed_pagination_duration: [`p(95)<${strict ? 1200 : 1200 * RELAXED_FACTOR}`],
  };

  for (const [name, budget] of Object.entries(LATENCY_BUDGET)) {
    thresholds[`http_req_duration{name:${name}}`] = strict
      ? [`p(95)<${budget.p95}`, `p(99)<${budget.p99}`]
      : [`p(95)<${budget.p95 * RELAXED_FACTOR}`];
  }
  return thresholds;
}
