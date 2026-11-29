/**
 * Shared exports for every test type: setup() and one exec function per scenario.
 * Test files re-export these and only differ in `options` (the load profile).
 */
import { seed } from '../lib/setup.ts';
import type { SeedData } from '../lib/types.ts';
import { browseFeed as browseFeedFlow } from '../flows/browseFeed.ts';
import { readJokePage as readJokePageFlow } from '../flows/readJokePage.ts';
import { viewProfile as viewProfileFlow } from '../flows/viewProfile.ts';
import { shareCard as shareCardFlow } from '../flows/shareCard.ts';
import { checkSession as checkSessionFlow } from '../flows/checkSession.ts';
import { vote as voteFlow } from '../flows/vote.ts';

export function setup(): SeedData {
  return seed();
}

export const browseFeed = () => browseFeedFlow();
export const readJokePage = (data: SeedData) => readJokePageFlow(data);
export const viewProfile = (data: SeedData) => viewProfileFlow(data);
export const shareCard = (data: SeedData) => shareCardFlow(data);
export const checkSession = () => checkSessionFlow();
export const vote = (data: SeedData) => voteFlow(data);
