/**
 * Stable `name` tags for every request. URLs with IDs/cursors are grouped under one name so
 * metrics stay low-cardinality and thresholds can target an endpoint.
 */
export const ENDPOINT = {
  listJokes: 'GET /api/jokes',
  listUserJokes: 'GET /api/users/{userId}/jokes',
  vote: 'POST /api/jokes/{jokeId}/vote',
  shareCard: 'GET /joke/{jokeId}/opengraph-image',
  authSession: 'GET /api/auth/session',
  authProviders: 'GET /api/auth/providers',
  authCsrf: 'GET /api/auth/csrf',
  pageHome: 'GET /',
  pageJoke: 'GET /joke/{jokeId}',
  pageProfile: 'GET /u/{userId}',
} as const;

export type EndpointName = (typeof ENDPOINT)[keyof typeof ENDPOINT];
