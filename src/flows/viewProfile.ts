import { group } from 'k6';
import { ENDPOINT } from '../lib/endpoints.ts';
import { api } from '../lib/api.ts';
import { checkError, checkHtml, checkJokePage } from '../lib/checks.ts';
import type { SeedData } from '../lib/types.ts';
import { pick, think } from '../lib/utils.ts';

/** Journey: open a member's profile page and load their jokes (plus the next batch, sometimes). */
export function viewProfile(data: SeedData): void {
  group('View profile', () => {
    const userId = pick(data.authorIds);

    if (Math.random() < 0.3) {
      checkHtml(api.page(`/u/${encodeURIComponent(userId)}`, ENDPOINT.pageProfile), 'profile page');
      think(1, 2);
    }

    const page = checkJokePage(api.listUserJokes(userId), 'user jokes');
    if (page?.nextCursor && Math.random() < 0.4) {
      think(1, 3);
      checkJokePage(api.listUserJokes(userId, page.nextCursor), 'user jokes next page');
    }

    if (Math.random() < 0.05) {
      checkError(
        api.listUserJokes('k6-nonexistent-user', null, { expected: [404] }),
        'unknown user',
        404,
        'not_found',
      );
    }
  });
  think();
}
