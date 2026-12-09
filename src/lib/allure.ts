import crypto from 'k6/crypto';
import { env } from '../config/env.ts';

/**
 * Turns k6's end-of-test summary into Allure result files, so a run can be browsed as an
 * Allure report (`npm run report`).
 *
 * - Every threshold metric becomes a test (failed when any of its rules is crossed).
 * - Every check becomes a test, grouped by journey (failed when any iteration failed it).
 * - A "Run summary" test carries the latency table, the text summary and the raw JSON.
 */

interface SummaryMetric {
  type: string;
  contains?: string;
  values: Record<string, number>;
  thresholds?: Record<string, { ok: boolean }>;
}

interface SummaryCheck {
  name: string;
  passes: number;
  fails: number;
}

interface SummaryGroup {
  name: string;
  groups: SummaryGroup[];
  checks: SummaryCheck[];
}

export interface SummaryData {
  metrics: Record<string, SummaryMetric>;
  root_group: SummaryGroup;
  state?: { testRunDurationMs?: number };
}

type Status = 'passed' | 'failed';

interface Label {
  name: string;
  value: string;
}

interface AllureResult {
  uuid: string;
  historyId: string;
  testCaseId: string;
  name: string;
  fullName: string;
  status: Status;
  statusDetails?: { message?: string; trace?: string };
  stage: 'finished';
  start: number;
  stop: number;
  labels: Label[];
  parameters: { name: string; value: string }[];
  steps: { name: string; status: Status; stage: 'finished'; start: number; stop: number }[];
  attachments: { name: string; source: string; type: string }[];
  description?: string;
}

const RESULTS_DIR = (__ENV.ALLURE_RESULTS_DIR || 'allure-results').replace(/\/+$/, '');

function uuid(): string {
  const hex = Array.from(new Uint8Array(crypto.randomBytes(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function fmt(metric: SummaryMetric, key: string): string {
  const value = metric.values[key];
  if (value === undefined) return 'n/a';
  if (metric.type === 'rate') return `${(value * 100).toFixed(2)}%`;
  if (metric.contains === 'time') return value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${value.toFixed(0)} ms`;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** "p(95)<700" -> "p(95)" ; "rate<0.01" -> "rate" */
function aggregateOf(rule: string): string {
  return rule.split(/[<>=!]/)[0].trim();
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function buildAllureResults(testName: string, data: SummaryData, textSummary: string): Record<string, string> {
  const files: Record<string, string> = {};
  const stop = Date.now();
  const start = stop - Math.round(data.state?.testRunDurationMs ?? 0);
  const parentSuite = `k6 ${testName} test`;

  const commonLabels: Label[] = [
    { name: 'parentSuite', value: parentSuite },
    { name: 'tag', value: testName },
    { name: 'framework', value: 'k6' },
    { name: 'language', value: 'typescript' },
    { name: 'host', value: env.baseUrl },
  ];

  const add = (r: Omit<AllureResult, 'uuid' | 'historyId' | 'testCaseId' | 'stage' | 'start' | 'stop'>) => {
    const id = uuid();
    const historyId = crypto.md5(`${testName}:${r.fullName}`, 'hex');
    const result: AllureResult = { uuid: id, historyId, testCaseId: historyId, stage: 'finished', start, stop, ...r };
    files[`${RESULTS_DIR}/${id}-result.json`] = JSON.stringify(result);
  };

  const attach = (name: string, type: string, ext: string, content: string) => {
    const source = `${uuid()}-attachment.${ext}`;
    files[`${RESULTS_DIR}/${source}`] = content;
    return { name, source, type };
  };

  // 1. Thresholds: one test per metric, one step per rule.
  for (const [metricName, metric] of Object.entries(data.metrics)) {
    if (!metric.thresholds) continue;
    const rules = Object.entries(metric.thresholds);
    const failed = rules.filter(([, t]) => !t.ok);
    const status: Status = failed.length ? 'failed' : 'passed';
    const endpoint = /\{name:(.+)\}$/.exec(metricName)?.[1];

    add({
      name: endpoint ? `${endpoint} latency` : metricName,
      fullName: `thresholds.${metricName}`,
      status,
      statusDetails: failed.length
        ? {
            message: failed
              .map(([rule]) => `${metricName}: ${rule} crossed (actual ${aggregateOf(rule)} = ${fmt(metric, aggregateOf(rule))})`)
              .join('\n'),
          }
        : undefined,
      labels: [
        ...commonLabels,
        { name: 'suite', value: 'Thresholds' },
        { name: 'subSuite', value: endpoint ? 'Endpoint latency' : 'Overall' },
        { name: 'feature', value: endpoint ?? metricName },
        { name: 'severity', value: 'critical' },
      ],
      parameters: rules.map(([rule]) => ({ name: rule, value: fmt(metric, aggregateOf(rule)) })),
      steps: rules.map(([rule, t]) => ({
        name: `${rule} (actual ${fmt(metric, aggregateOf(rule))})`,
        status: t.ok ? 'passed' : 'failed',
        stage: 'finished',
        start,
        stop,
      })),
      attachments: [],
    });
  }

  // 2. Checks: one test per check, grouped by the k6 group (user journey) it ran in.
  const walk = (group: SummaryGroup, path: string[]) => {
    const journey = path.join(' / ') || 'Ungrouped';
    for (const c of group.checks) {
      const total = c.passes + c.fails;
      const status: Status = c.fails > 0 ? 'failed' : 'passed';
      add({
        name: c.name,
        fullName: `checks.${journey}.${c.name}`,
        status,
        statusDetails:
          status === 'failed'
            ? { message: `${c.fails} of ${total} failed (${((c.fails / total) * 100).toFixed(2)}%)` }
            : undefined,
        labels: [
          ...commonLabels,
          { name: 'suite', value: 'Checks' },
          { name: 'subSuite', value: journey },
          { name: 'feature', value: journey },
          { name: 'severity', value: 'normal' },
        ],
        parameters: [
          { name: 'passes', value: String(c.passes) },
          { name: 'fails', value: String(c.fails) },
        ],
        steps: [],
        attachments: [],
      });
    }
    for (const g of group.groups) walk(g, [...path, g.name]);
  };
  walk(data.root_group, []);

  // 3. Run summary with attachments.
  const thresholdsFailed = Object.values(data.metrics).some((m) => m.thresholds && Object.values(m.thresholds).some((t) => !t.ok));
  const latencyRows = Object.entries(data.metrics)
    .filter(([name]) => name.startsWith('http_req_duration{name:'))
    .map(([name, m]) => {
      const endpoint = name.slice('http_req_duration{name:'.length, -1);
      return `<tr><td>${escapeHtml(endpoint)}</td>${['med', 'p(95)', 'p(99)', 'max']
        .map((k) => `<td>${fmt(m, k)}</td>`)
        .join('')}</tr>`;
    })
    .join('');
  const totals = data.metrics;
  const table =
    '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
    'body{font:14px system-ui,sans-serif;margin:16px}table{border-collapse:collapse}' +
    'td,th{border:1px solid #ccc;padding:4px 10px;text-align:right}td:first-child,th:first-child{text-align:left}' +
    '</style></head><body>' +
    `<p>Target: ${escapeHtml(env.baseUrl)}<br>Requests: ${fmt(totals.http_reqs, 'count')} ` +
    `(${fmt(totals.http_reqs, 'rate')}/s), failed: ${fmt(totals.http_req_failed, 'rate')}, ` +
    `checks passed: ${fmt(totals.checks, 'rate')}</p>` +
    '<table><tr><th>Endpoint</th><th>Median</th><th>p95</th><th>p99</th><th>Max</th></tr>' +
    latencyRows +
    '</table></body></html>';

  add({
    name: 'Run summary',
    fullName: 'summary',
    status: thresholdsFailed ? 'failed' : 'passed',
    statusDetails: thresholdsFailed ? { message: 'One or more thresholds were crossed. See the Thresholds suite.' } : undefined,
    description: `k6 ${testName} test against ${env.baseUrl}.`,
    labels: [...commonLabels, { name: 'suite', value: 'Summary' }, { name: 'severity', value: 'blocker' }],
    parameters: [
      { name: 'BASE_URL', value: env.baseUrl },
      { name: 'BASE_RATE', value: String(env.baseRate) },
      { name: 'DURATION_SCALE', value: String(env.durationScale) },
    ],
    steps: [],
    attachments: [
      attach('Endpoint latency', 'text/html', 'html', table),
      attach('k6 text summary', 'text/plain', 'txt', textSummary),
      attach('k6 summary JSON', 'application/json', 'json', JSON.stringify(data, null, 2)),
    ],
  });

  files[`${RESULTS_DIR}/environment.properties`] = [
    `Test=${testName}`,
    `Target=${env.baseUrl}`,
    `Base.rate=${env.baseRate}`,
    `Duration.scale=${env.durationScale}`,
    'Tool=k6',
  ].join('\n');

  return files;
}
