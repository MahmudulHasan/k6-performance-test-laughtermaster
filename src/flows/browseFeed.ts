import { group } from 'k6';
import { api } from '../lib/api.ts';
import { checkError, checkJokePage } from '../lib/checks.ts';
import { feedPagesLoaded, feedPaginationDuration } from '../lib/metrics.ts';
import { randomInt, think } from '../lib/utils.ts';

/**
 * Journey: open the "All jokes" feed and scroll through 1–4 batches using cursors.
 * Occasionally sends a corrupted cursor to verify the documented 400 path under load.
 */
export function browseFeed(): void {
  group('Browse feed', () => {
    let serverTime = 0; // sum of request durations only, excluding think time
    const pagesWanted = randomInt(1, 4);
    let cursor: string | null = null;
    let loaded = 0;

    for (let i = 0; i < pagesWanted; i++) {
      const res = api.listJokes(cursor);
      serverTime += res.timings.duration;
      const page = checkJokePage(res, i === 0 ? 'feed first page' : 'feed next page');
      if (!page) break;
      loaded++;
      cursor = page.nextCursor;
      if (!cursor) break; // reached the end of the list
      think(1, 4); // reading jokes before scrolling
    }

    feedPagesLoaded.add(loaded);
    feedPaginationDuration.add(serverTime);

    if (Math.random() < 0.05) {
      checkError(api.listJokes('not-a-real-cursor', { expected: [400] }), 'feed invalid cursor', 400, 'invalid_cursor');
    }
  });
  think();
}
