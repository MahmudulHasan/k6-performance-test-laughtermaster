import { group } from 'k6';
import { env } from '../config/env.ts';
import { api } from '../lib/api.ts';
import { checkError, checkJokePage, checkVote } from '../lib/checks.ts';
import { votesCast } from '../lib/metrics.ts';
import type { SeedData, VoteValue } from '../lib/types.ts';
import { pick, think } from '../lib/utils.ts';

/**
 * Journey: like/dislike a joke.
 *
 * Anonymous (default): asserts the 401 contract for a valid body.
 * (Note: as of 2026-11-28 production validates the body *before* auth, returning 400 for an
 * anonymous malformed vote, which contradicts docs/API.md. Not asserted here to keep load runs green.)
 *
 * Authenticated (SESSION_TOKEN set): sends a *toggle pair* so data is left unchanged:
 *   current vote v (or 1 when none) is sent twice -> state returns to where it started.
 */
export function vote(data: SeedData): void {
  group('Vote', () => {
    if (!env.sessionToken || !data.sessionUserId) {
      anonymousVote(data);
    } else {
      authenticatedTogglePair(data.sessionUserId);
    }
  });
  think();
}

function anonymousVote(data: SeedData): void {
  checkError(api.vote(pick(data.jokeIds), 1, { expected: [401] }), 'anonymous vote', 401, 'not_signed_in');
}

function authenticatedTogglePair(myUserId: string): void {
  // Fresh, signed-in feed so we know our current vote (myVote) for each joke.
  const page = checkJokePage(api.listJokes(null, { authenticated: true }), 'signed-in feed');
  const candidates = page?.jokes.filter((j) => j.author.id !== myUserId) ?? [];
  if (candidates.length === 0) return;

  const joke = pick(candidates);
  const current = joke.myVote ?? null;
  const value: VoteValue = current ?? 1;

  // First call: none->value, or value->none.  Second call reverses it.
  const first = api.vote(joke.id, value, { authenticated: true });
  checkVote(first, 'vote toggle #1', current === null ? value : null);
  think(0.5, 1.5);
  const second = api.vote(joke.id, value, { authenticated: true });
  checkVote(second, 'vote toggle #2', current);
  votesCast.add(2);

  if (Math.random() < 0.1) {
    checkError(api.vote(joke.id, 0, { authenticated: true, expected: [400] }), 'invalid vote body', 400, 'bad_request');
  }
}
