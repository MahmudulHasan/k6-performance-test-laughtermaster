import type { Scenario } from 'k6/options';
import { env, scaled } from './env.ts';

/**
 * Workload model: share of traffic each user journey receives.
 * Each journey becomes its own k6 scenario so it can be rated, tagged and reported independently.
 * `exec` must match a function exported from the test file (see tests/_workload.ts).
 */
export const WORKLOAD_MIX = {
  browseFeed: 0.45,
  readJokePage: 0.2,
  viewProfile: 0.15,
  shareCard: 0.1,
  checkSession: 0.07,
  vote: 0.03,
} as const;

export type Flow = keyof typeof WORKLOAD_MIX;

export interface Stage {
  /** Target rate as a multiple of env.baseRate. */
  load: number;
  duration: string;
}

/**
 * Open-model (arrival-rate) scenarios: new iterations start at a fixed rate regardless of
 * how slow the system is, which is how real web traffic behaves.
 */
function arrivalScenarios(stages: Stage[], maxLoad: number): Record<string, Scenario> {
  const scenarios: Record<string, Scenario> = {};
  for (const [flow, weight] of Object.entries(WORKLOAD_MIX)) {
    // Iterations per minute; never round a non-zero stage down to 0 (ramp-down stays at 0).
    const rate = (load: number) => (load === 0 ? 0 : Math.max(1, Math.round(env.baseRate * load * weight * 60)));
    const peakPerSecond = rate(maxLoad) / 60;
    scenarios[flow] = {
      executor: 'ramping-arrival-rate',
      exec: flow,
      startRate: 0,
      timeUnit: '1m', // per-minute rates keep low-weight flows above 1 iteration
      // Little's law: concurrent VUs ~= arrival rate x iteration time. Iterations include think
      // time (~5-15s), so pre-allocate for ~10s and allow headroom up to ~30s when the system slows.
      preAllocatedVUs: Math.max(2, Math.ceil(peakPerSecond * 10)),
      maxVUs: Math.max(10, Math.ceil(peakPerSecond * 30)),
      stages: stages.map((s) => ({ target: rate(s.load), duration: scaled(s.duration) })),
      tags: { flow },
      gracefulStop: '30s',
    };
  }
  return scenarios;
}

const maxOf = (stages: Stage[]) => Math.max(...stages.map((s) => s.load));

/** Smoke: one VU per flow, a few iterations; validates scripts and the system's basic health. */
export function smokeScenarios(): Record<string, Scenario> {
  const scenarios: Record<string, Scenario> = {};
  for (const flow of Object.keys(WORKLOAD_MIX)) {
    scenarios[flow] = {
      executor: 'per-vu-iterations',
      exec: flow,
      vus: 1,
      iterations: 2,
      maxDuration: '2m',
      tags: { flow },
    };
  }
  return scenarios;
}

/** Load: ramp to expected average traffic, hold, ramp down. */
export const LOAD_STAGES: Stage[] = [
  { load: 1, duration: '2m' },
  { load: 1, duration: '10m' },
  { load: 0, duration: '1m' },
];

/** Stress: step above normal traffic to find degradation. */
export const STRESS_STAGES: Stage[] = [
  { load: 1, duration: '2m' },
  { load: 2, duration: '5m' },
  { load: 3, duration: '5m' },
  { load: 4, duration: '5m' },
  { load: 5, duration: '5m' },
  { load: 0, duration: '2m' },
];

/** Spike: sudden surge (e.g. a joke going viral), then recovery. */
export const SPIKE_STAGES: Stage[] = [
  { load: 1, duration: '1m' },
  { load: 8, duration: '30s' },
  { load: 8, duration: '2m' },
  { load: 1, duration: '30s' },
  { load: 1, duration: '2m' },
  { load: 0, duration: '30s' },
];

/** Soak: normal traffic for a long time to surface leaks, cold-start churn and quota issues. */
export function soakStages(): Stage[] {
  return [
    { load: 1, duration: '5m' },
    { load: 1, duration: env.soakDuration },
    { load: 0, duration: '5m' },
  ];
}

/** Breakpoint: steadily increasing load until thresholds abort the run. */
export const BREAKPOINT_STAGES: Stage[] = [{ load: 20, duration: '20m' }];

export function scenariosFor(stages: Stage[]): Record<string, Scenario> {
  return arrivalScenarios(stages, maxOf(stages));
}
