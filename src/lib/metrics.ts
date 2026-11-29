import { Counter, Rate, Trend } from 'k6/metrics';

/** Responses that returned 2xx but violated the documented contract (shape/invariants). */
export const apiContractErrors = new Rate('api_contract_errors');

/** Total server time (excluding think time) for a user to page through several feed batches. */
export const feedPaginationDuration = new Trend('feed_pagination_duration', true);

/** How many feed pages a user scrolled per iteration. */
export const feedPagesLoaded = new Trend('feed_pages_loaded');

/** Total jokes received across all list calls. */
export const jokesReceived = new Counter('jokes_received');

/** Votes cast by the authenticated vote flow (each toggle pair counts as 2). */
export const votesCast = new Counter('votes_cast');
