# LaughterMaster k6 tests

Performance tests for [LaughterMaster](https://laughter-master.vercel.app), written in TypeScript with k6.
They cover the endpoints in the [API doc](https://github.com/MahmudulHasan/LaughterMaster/blob/main/docs/API.md).

## Getting started

You need [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) (v1 or newer, since it runs TypeScript directly).
The npm scripts use `./bin/k6` if it's there, and the `k6` on your PATH otherwise.

```bash
npm install
npm run test:smoke
```

Start with the smoke test. It's quick and tells you whether the scripts and the site are working.

## Running tests

```bash
npm run test:smoke
npm run test:load
npm run test:stress
npm run test:spike
npm run test:soak
npm run test:breakpoint
```

Everything except the smoke test refuses to run against the live site, so you don't hit production by accident.
Add `-e CONFIRM_PROD=true` when you really mean it, or point it somewhere else with `BASE_URL`:

```bash
k6 run -e CONFIRM_PROD=true src/tests/load.test.ts
k6 run -e BASE_URL=http://localhost:3000 src/tests/load.test.ts
```

Other options you might want:

- `BASE_RATE` sets how many iterations per second the load test runs. The default is 5.
- `DURATION_SCALE=0.1` shortens every stage, which is handy for a quick try.
- `SESSION_TOKEN` is your session cookie. It turns on real voting. Each vote is sent twice, so your votes end up where they started.

## How it's organized

- `src/tests/` has one file per test type.
- `src/flows/` has the user journeys: browsing the feed, opening a joke, viewing a profile, the share image, sign-in endpoints and voting.
- `src/config/` holds the traffic mix, the load stages and the latency limits.
- `src/lib/` has the API client, checks and custom metrics.

Each run saves a JSON summary in `reports/`.

## Allure report

Every test run also writes Allure results to `allure-results/`. To turn them into a report and open it:

```bash
npm run report
npm run report:open
```

You'll see each threshold and each check as a test, plus a "Run summary" with a latency table per endpoint.
The `test:*` scripts clear `allure-results/` first, so the report always shows the latest run.
Trends across runs are kept in `allure-history/`.

Allure 3 runs on Node, so you don't need Java.

## CI

GitHub Actions runs the smoke test on every push (`.github/workflows/k6.yml`).
The run page shows a short results table, and the Allure report and k6 dashboard can be downloaded as artifacts.

For a bigger test, open the Actions tab, pick "k6 performance tests", click "Run workflow" and choose a profile.
Tick "Allow non-smoke profiles against production" only when you mean it.

## Notes

The latency limits in `src/config/thresholds.ts` come from a load test on 8 December 2026, with some headroom.
If you test from another location or change the site a lot, run the load test again and adjust them.

On a Mac, put `caffeinate -i` in front of long runs and keep the lid open. If the machine sleeps, the results are useless.

One thing I noticed: a signed-out vote with a bad body returns 400.
The API doc says the sign-in check comes first, so it should be 401.
