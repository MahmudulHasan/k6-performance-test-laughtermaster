import { group } from 'k6';
import { api } from '../lib/api.ts';
import { checkPng } from '../lib/checks.ts';
import type { SeedData } from '../lib/types.ts';
import { pick, think } from '../lib/utils.ts';

/**
 * Journey: a social network crawler fetches a joke's Open Graph image.
 * Image generation is the most CPU-heavy endpoint, so it has its own latency budget.
 * Unknown jokes must still return 200 image/png (no existence leak).
 */
export function shareCard(data: SeedData): void {
  group('Share card', () => {
    const unknown = Math.random() < 0.05;
    const jokeId = unknown ? 'k6-nonexistent-joke' : pick(data.jokeIds);
    checkPng(api.shareCard(jokeId), unknown ? 'share card (unknown joke)' : 'share card');
  });
  think(0.5, 1.5);
}
