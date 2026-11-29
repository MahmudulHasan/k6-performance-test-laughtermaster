import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';
import { env } from '../config/env.ts';

/**
 * Builds a handleSummary() that keeps the console summary and also writes a machine-readable
 * JSON report to reports/<test>-<timestamp>.json (for CI artifacts / trend comparison).
 */
export function summaryHandler(testName: string) {
  return function handleSummary(data: Record<string, unknown>): Record<string, string> {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const report = { test: testName, target: env.baseUrl, finishedAt: new Date().toISOString(), ...data };
    return {
      stdout: textSummary(data, { indent: ' ', enableColors: true }),
      [`reports/${testName}-${stamp}.json`]: JSON.stringify(report, null, 2),
    };
  };
}
