// Prints a Markdown summary of the newest k6 JSON report (for $GITHUB_STEP_SUMMARY).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'reports';
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => join(dir, f))
  .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);

if (files.length === 0) {
  console.log('No k6 report was written. Check the "Run k6" step log.');
  process.exit(0);
}

const report = JSON.parse(readFileSync(files[0], 'utf8'));
const m = report.metrics;
const ms = (v) => (v === undefined ? 'n/a' : v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`);
const pct = (v) => `${(v * 100).toFixed(2)}%`;

const crossed = Object.entries(m).flatMap(([name, metric]) =>
  Object.entries(metric.thresholds ?? {})
    .filter(([, t]) => !t.ok)
    .map(([rule]) => `${name} \`${rule}\``),
);

const lines = [
  `## k6 ${report.test} test ${crossed.length ? '❌' : '✅'}`,
  '',
  `Target: ${report.target}`,
  '',
  `Requests: ${m.http_reqs.values.count} (${m.http_reqs.values.rate.toFixed(2)}/s), ` +
    `failed: ${pct(m.http_req_failed.values.rate)}, checks passed: ${pct(m.checks.values.rate)}`,
  '',
];

if (crossed.length) {
  lines.push('**Thresholds crossed:**', '', ...crossed.map((c) => `- ${c}`), '');
}

lines.push('| Endpoint | Median | p95 | p99 | Max |', '|---|---|---|---|---|');
for (const [name, metric] of Object.entries(m)) {
  // Skip endpoints this run never called (k6 still reports them, with all zeros).
  if (!name.startsWith('http_req_duration{name:') || metric.values.max === 0) continue;
  const v = metric.values;
  lines.push(`| ${name.slice(23, -1)} | ${ms(v.med)} | ${ms(v['p(95)'])} | ${ms(v['p(99)'])} | ${ms(v.max)} |`);
}
lines.push('', 'Download the Allure report and k6 dashboard from the run artifacts.');

console.log(lines.join('\n'));
