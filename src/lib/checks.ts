import { check } from 'k6';
import type { RefinedResponse, ResponseType } from 'k6/http';
import { apiContractErrors, jokesReceived } from './metrics.ts';
import type { ApiError, Joke, JokePage, Session, VoteResult } from './types.ts';
import { parseJson } from './utils.ts';

type Res = RefinedResponse<ResponseType | undefined>;

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const BATCH_SIZE = 20;

function isValidJoke(j: Joke, allowPending: boolean): boolean {
  return (
    typeof j.id === 'string' &&
    j.id.length > 0 &&
    j.id.length <= 200 &&
    typeof j.text === 'string' &&
    j.text.length > 0 &&
    (j.status === 'approved' || (allowPending && j.status === 'pending')) &&
    typeof j.author?.id === 'string' &&
    typeof j.author?.displayName === 'string' &&
    ISO_UTC.test(j.createdAt) &&
    j.isBot === false &&
    // Privacy invariant from the API doc: no emails or vote counts, ever.
    !('email' in (j.author as object)) &&
    !('votes' in j) &&
    !('score' in j)
  );
}

/** Validates a JokePage response; returns the parsed page (or null) for follow-up requests. */
export function checkJokePage(res: Res, label: string, { allowPending = false } = {}): JokePage | null {
  const page = parseJson<JokePage>(res.body as string);
  const ok = check(res, {
    [`${label}: status 200`]: (r) => r.status === 200,
    [`${label}: is JSON`]: () => page !== null,
    [`${label}: no-store caching`]: (r) => /no-store/.test(r.headers['Cache-Control'] ?? ''),
  });
  const contractOk = check(page, {
    [`${label}: has jokes[] and nextCursor`]: (p) =>
      !!p && Array.isArray(p.jokes) && (p.nextCursor === null || typeof p.nextCursor === 'string'),
    [`${label}: batch size <= ${BATCH_SIZE}`]: (p) => !!p && p.jokes.length <= BATCH_SIZE,
    [`${label}: jokes match contract`]: (p) => !!p && p.jokes.every((j) => isValidJoke(j, allowPending)),
    [`${label}: newest first`]: (p) =>
      !!p && p.jokes.every((j, i, a) => i === 0 || a[i - 1].createdAt >= j.createdAt),
  });
  apiContractErrors.add(ok && !contractOk);
  if (page?.jokes) jokesReceived.add(page.jokes.length);
  return ok ? page : null;
}

export function checkError(res: Res, label: string, status: number, code: string): boolean {
  const body = parseJson<ApiError>(res.body as string);
  const ok = check(res, {
    [`${label}: status ${status}`]: (r) => r.status === status,
    [`${label}: error "${code}"`]: () => body?.error === code,
  });
  apiContractErrors.add(res.status === status && body?.error !== code);
  return ok;
}

export function checkVote(res: Res, label: string, expected: VoteResult['myVote']): boolean {
  const body = parseJson<VoteResult>(res.body as string);
  const ok = check(res, {
    [`${label}: status 200`]: (r) => r.status === 200,
    [`${label}: myVote is ${expected}`]: () => body !== null && body.myVote === expected,
  });
  apiContractErrors.add(res.status === 200 && body?.myVote !== expected);
  return ok;
}

export function checkPng(res: Res, label: string): boolean {
  return check(res, {
    [`${label}: status 200`]: (r) => r.status === 200,
    [`${label}: image/png`]: (r) => (r.headers['Content-Type'] ?? '').startsWith('image/png'),
  });
}

export function checkHtml(res: Res, label: string): boolean {
  return check(res, {
    [`${label}: status 200`]: (r) => r.status === 200,
    [`${label}: text/html`]: (r) => (r.headers['Content-Type'] ?? '').includes('text/html'),
  });
}

export function checkSession(res: Res, label: string, signedIn: boolean): Session | null {
  const body = parseJson<Session | null>(res.body as string);
  check(res, {
    [`${label}: status 200`]: (r) => r.status === 200,
    [`${label}: ${signedIn ? 'has user' : 'is null'}`]: () => (signedIn ? !!body?.user?.id : body === null),
    [`${label}: no email exposed`]: () => !(body?.user && 'email' in body.user),
  });
  return body;
}

export function checkJson(res: Res, label: string, predicate: (body: unknown) => boolean): boolean {
  const body = parseJson<unknown>(res.body as string);
  return check(res, {
    [`${label}: status 200`]: (r) => r.status === 200,
    [`${label}: body valid`]: () => body !== null && predicate(body),
  });
}
