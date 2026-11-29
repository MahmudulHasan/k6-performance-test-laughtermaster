import { group } from 'k6';
import { ENDPOINT } from '../lib/endpoints.ts';
import { api } from '../lib/api.ts';
import { checkHtml } from '../lib/checks.ts';
import type { SeedData } from '../lib/types.ts';
import { pick, think } from '../lib/utils.ts';

/** Journey: land on the home page, then open a single joke's page (e.g. from a shared link). */
export function readJokePage(data: SeedData): void {
  group('Read joke page', () => {
    if (Math.random() < 0.5) {
      checkHtml(api.page('/', ENDPOINT.pageHome), 'home page');
      think(1, 3);
    }
    const jokeId = pick(data.jokeIds);
    checkHtml(api.page(`/joke/${encodeURIComponent(jokeId)}`, ENDPOINT.pageJoke), 'joke page');
  });
  think(2, 5);
}
