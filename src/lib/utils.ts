import { sleep } from 'k6';
import { env } from '../config/env.ts';

/** Random think time between user actions, mimicking a human reading the page. */
export function think(minSeconds = 1, maxSeconds = 3): void {
  if (!env.thinkTime) return;
  sleep(minSeconds + Math.random() * (maxSeconds - minSeconds));
}

export function pick<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick() called with an empty array');
  return items[Math.floor(Math.random() * items.length)];
}

export function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** Safe JSON parse of a k6 response body. Returns null when the body is not JSON. */
export function parseJson<T>(body: string | ArrayBuffer | null): T | null {
  if (typeof body !== 'string' || body.length === 0) return null;
  try {
    return JSON.parse(body) as T;
  } catch {
    return null;
  }
}
