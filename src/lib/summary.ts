import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';
import { env } from '../config/env.ts';
import { buildAllureResults, type SummaryData } from './allure.ts';

/**
 * Builds a handleSummary() that:
 * - prints the usual console summary,
 * - writes the raw JSON to reports/<test>-<timestamp>.json,
 * - writes Allure results to allure-results/ (turn them into a report with `npm run report`).
 */
export function summaryHandler(testName: string) {
  return function handleSummary(data: SummaryData): Record<string, string> {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const report = { test: testName, target: env.baseUrl, finishedAt: new Date().toISOString(), ...data };
    return {
      stdout: textSummary(data, { indent: ' ', enableColors: true }),
      [`reports/${testName}-${stamp}.json`]: JSON.stringify(report, null, 2),
      ...buildAllureResults(testName, data, textSummary(data, { indent: ' ', enableColors: false })),
    };
  };
}
