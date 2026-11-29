import { env } from '../config/env.ts';
import { api } from './api.ts';
import type { JokePage, SeedData, Session } from './types.ts';
import { parseJson } from './utils.ts';

const SEED_PAGES = 3;

/**
 * Runs once before the test: collects real joke and author IDs so VUs request existing data
 * (realistic cache behaviour) instead of hard-coded IDs that may disappear.
 * Requests here are tagged `name` too, but run outside scenarios so they don't skew results much.
 */
export function seed(): SeedData {
  const jokeIds = new Set<string>();
  const authorIds = new Set<string>();
  let cursor: string | null = null;

  for (let i = 0; i < SEED_PAGES; i++) {
    const res = api.listJokes(cursor);
    if (res.status !== 200) {
      throw new Error(`Setup: GET /api/jokes returned ${res.status}; is ${env.baseUrl} up?`);
    }
    const page = parseJson<JokePage>(res.body as string);
    if (!page) throw new Error('Setup: /api/jokes did not return JSON');
    for (const joke of page.jokes) {
      jokeIds.add(joke.id);
      authorIds.add(joke.author.id);
    }
    cursor = page.nextCursor;
    if (!cursor) break;
  }

  if (jokeIds.size === 0) throw new Error('Setup: no public jokes found, nothing to test against.');

  let sessionUserId: string | null = null;
  if (env.sessionToken) {
    const session = parseJson<Session | null>(api.authSession({ authenticated: true }).body as string);
    sessionUserId = session?.user?.id ?? null;
    if (!sessionUserId) {
      console.warn('SESSION_TOKEN was provided but /api/auth/session returned no user; vote flow will run anonymously.');
    }
  }

  console.log(
    `Seeded ${jokeIds.size} jokes / ${authorIds.size} authors from ${env.baseUrl}` +
      (sessionUserId ? ' (authenticated vote flow enabled)' : ''),
  );
  return { jokeIds: [...jokeIds], authorIds: [...authorIds], sessionUserId };
}
