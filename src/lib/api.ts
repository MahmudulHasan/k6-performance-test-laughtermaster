import http, { type RefinedParams, type RefinedResponse, type ResponseType } from 'k6/http';
import { env } from '../config/env.ts';
import { ENDPOINT, type EndpointName } from './endpoints.ts';
import type { VoteValue } from './types.ts';

/**
 * Thin, typed client for the LaughterMaster HTTP API.
 * - Every request gets a stable `name` tag (low-cardinality metrics, per-endpoint thresholds).
 * - `expected` declares which statuses are *not* failures, so negative tests (400/401/404)
 *   don't pollute `http_req_failed`.
 * - A descriptive User-Agent lets you separate synthetic traffic in Vercel logs/analytics.
 */

const USER_AGENT = 'k6-laughtermaster-perf/1.0 (+performance test)';

type Res = RefinedResponse<ResponseType | undefined>;

interface RequestOptions {
  expected?: number[];
  authenticated?: boolean;
  headers?: Record<string, string>;
  /** Skip storing the body (e.g. images) to save memory; status and timings are still recorded. */
  discardBody?: boolean;
}

function params(name: EndpointName, opts: RequestOptions = {}): RefinedParams<ResponseType> {
  const headers: Record<string, string> = {
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
    ...opts.headers,
  };
  if (opts.authenticated && env.sessionToken) {
    headers.Cookie = `${env.sessionCookieName}=${env.sessionToken}`;
  }
  return {
    headers,
    tags: { name },
    responseCallback: http.expectedStatuses(...(opts.expected ?? [200])),
    responseType: opts.discardBody ? 'none' : 'text',
    // Treat each VU like a fresh browser: don't let k6's cookie jar carry state between calls.
    jar: new http.CookieJar(),
  } as RefinedParams<ResponseType>;
}

const url = (path: string) => `${env.baseUrl}${path}`;
const enc = encodeURIComponent;

export const api = {
  listJokes(cursor?: string | null, opts?: RequestOptions): Res {
    const qs = cursor ? `?cursor=${enc(cursor)}` : '';
    return http.get(url(`/api/jokes${qs}`), params(ENDPOINT.listJokes, opts));
  },

  listUserJokes(userId: string, cursor?: string | null, opts?: RequestOptions): Res {
    const qs = cursor ? `?cursor=${enc(cursor)}` : '';
    return http.get(url(`/api/users/${enc(userId)}/jokes${qs}`), params(ENDPOINT.listUserJokes, opts));
  },

  vote(jokeId: string, value: VoteValue | unknown, opts?: RequestOptions): Res {
    return http.post(
      url(`/api/jokes/${enc(jokeId)}/vote`),
      JSON.stringify({ value }),
      params(ENDPOINT.vote, { ...opts, headers: { 'Content-Type': 'application/json', ...opts?.headers } }),
    );
  },

  shareCard(jokeId: string, opts?: RequestOptions): Res {
    return http.get(
      url(`/joke/${enc(jokeId)}/opengraph-image`),
      params(ENDPOINT.shareCard, { discardBody: true, ...opts, headers: { Accept: 'image/png' } }),
    );
  },

  authSession(opts?: RequestOptions): Res {
    return http.get(url('/api/auth/session'), params(ENDPOINT.authSession, opts));
  },

  authProviders(opts?: RequestOptions): Res {
    return http.get(url('/api/auth/providers'), params(ENDPOINT.authProviders, opts));
  },

  authCsrf(opts?: RequestOptions): Res {
    return http.get(url('/api/auth/csrf'), params(ENDPOINT.authCsrf, opts));
  },

  /** Server-rendered HTML pages (document only; static assets are CDN-cached and out of scope). */
  page(path: string, name: EndpointName, opts?: RequestOptions): Res {
    return http.get(url(path), params(name, { ...opts, headers: { Accept: 'text/html', ...opts?.headers } }));
  },
};
