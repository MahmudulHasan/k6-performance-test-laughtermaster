/** Response shapes from docs/API.md. */

export interface Member {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export type JokeStatus = 'approved' | 'pending';
export type VoteValue = 1 | -1;

export interface Joke {
  id: string;
  text: string;
  status: JokeStatus;
  author: Member;
  createdAt: string;
  isBot: boolean;
  category: string | null;
  /** Present only for signed-in callers. */
  myVote?: VoteValue | null;
}

export interface JokePage {
  jokes: Joke[];
  nextCursor: string | null;
}

export interface ApiError {
  error: string;
}

export interface VoteResult {
  myVote: VoteValue | null;
}

export interface Session {
  user: { id: string; name: string; image: string | null };
  expires: string;
}

/** Data gathered once in setup() and shared (read-only) with every VU. */
export interface SeedData {
  jokeIds: string[];
  authorIds: string[];
  /** Signed-in member id, when SESSION_TOKEN is provided and valid. */
  sessionUserId: string | null;
}
