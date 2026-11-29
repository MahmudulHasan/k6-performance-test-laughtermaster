/**
 * Runtime configuration, read once from environment variables (`-e KEY=value`).
 * Keep every tunable here so test files stay declarative.
 */

const PRODUCTION_HOST = 'laughter-master.vercel.app';

function num(name: string, fallback: number): number {
  const raw = __ENV[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (Number.isNaN(value)) throw new Error(`Env ${name} must be a number, got "${raw}"`);
  return value;
}

function bool(name: string, fallback = false): boolean {
  const raw = __ENV[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes'].includes(raw.toLowerCase());
}

export const env = {
  /** Target origin, without trailing slash. */
  baseUrl: (__ENV.BASE_URL || `https://${PRODUCTION_HOST}`).replace(/\/+$/, ''),

  /**
   * Optional Auth.js session cookie value (`__Secure-authjs.session-token`).
   * When set, the vote flow runs authenticated "toggle pairs" that leave votes unchanged.
   * When unset, the vote flow only verifies the anonymous 401 path.
   */
  sessionToken: __ENV.SESSION_TOKEN || '',

  /** Cookie name; `authjs.session-token` (no __Secure- prefix) on plain-http localhost. */
  sessionCookieName: __ENV.SESSION_COOKIE_NAME || '__Secure-authjs.session-token',

  /** Base arrival rate (iterations/s across all flows) that load profiles scale from. */
  baseRate: num('BASE_RATE', 5),

  /** Multiplier on all profile durations, e.g. 0.1 for a quick dry-run. */
  durationScale: num('DURATION_SCALE', 1),

  /** Soak hold duration (e.g. "1h", "4h"). */
  soakDuration: __ENV.SOAK_DURATION || '1h',

  /** Heavy profiles against production must be explicitly confirmed. */
  confirmProduction: bool('CONFIRM_PROD'),

  /** Whether think time (sleep) is applied between user actions. */
  thinkTime: !bool('NO_THINK_TIME'),

  get isProduction(): boolean {
    return this.baseUrl.includes(PRODUCTION_HOST);
  },
};

/**
 * Throws when a heavy profile targets production without CONFIRM_PROD=true.
 * Called at init time so the test never starts.
 */
export function guardProduction(profile: string): void {
  if (env.isProduction && !env.confirmProduction) {
    throw new Error(
      `Refusing to run the "${profile}" profile against production (${env.baseUrl}). ` +
        'Re-run with -e CONFIRM_PROD=true if you own the site and accept the traffic/cost, ' +
        'or point BASE_URL at a preview/local deployment.',
    );
  }
}

/** Scales a k6 duration string like "5m" by env.durationScale (minimum 1s). */
export function scaled(duration: string): string {
  if (env.durationScale === 1) return duration;
  const match = /^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(duration);
  if (!match) throw new Error(`Unsupported duration "${duration}"`);
  const factor = { ms: 0.001, s: 1, m: 60, h: 3600 }[match[2] as 'ms' | 's' | 'm' | 'h'];
  const seconds = Math.max(1, Math.round(Number(match[1]) * factor * env.durationScale));
  return `${seconds}s`;
}
