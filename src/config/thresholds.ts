import type { Options } from 'k6/options';
import { ENDPOINT } from '../lib/endpoints.ts';

type Thresholds = NonNullable<Options['thresholds']>;

/** Per-endpoint p95/p99 latency budgets (ms). Tune these to your SLOs. */
const LATENCY_BUDGET: Record<string, { p95: number; p99: number }> = {
  [ENDPOINT.listJokes]: { p95: 800, p99: 1500 },
  [ENDPOINT.listUserJokes]: { p95: 800, p99: 1500 },
  [ENDPOINT.vote]: { p95: 800, p99: 1500 },
  [ENDPOINT.authSession]: { p95: 500, p99: 1000 },
  [ENDPOINT.authProviders]: { p95: 500, p99: 1000 },
  [ENDPOINT.authCsrf]: { p95: 500, p99: 1000 },
  [ENDPOINT.shareCard]: { p95: 2500, p99: 4000 },
  [ENDPOINT.pageHome]: { p95: 2000, p99: 3500 },
  [ENDPOINT.pageJoke]: { p95: 2000, p99: 3500 },
  [ENDPOINT.pageProfile]: { p95: 2000, p99: 3500 },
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
    http_req_duration: ['p(95)<2000'],
    // Custom metrics (see lib/metrics.ts)
    api_contract_errors: ['rate<0.01'],
    feed_pagination_duration: ['p(95)<3000'],
  };

  for (const [name, budget] of Object.entries(LATENCY_BUDGET)) {
    thresholds[`http_req_duration{name:${name}}`] = strict
      ? [`p(95)<${budget.p95}`, `p(99)<${budget.p99}`]
      : [`p(95)<${budget.p95 * 2}`];
  }
  return thresholds;
}
