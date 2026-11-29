# LaughterMaster k6 performance tests (TypeScript)

Performance tests for [laughter-master.vercel.app](https://laughter-master.vercel.app), based on its
[API doc](https://github.com/MahmudulHasan/LaughterMaster/blob/main/docs/API.md). Written in TypeScript,
which k6 (v1+) runs directly, with no bundler or build step.

## Setup

```bash
npm install          # TypeScript + @types/k6, used only for type-checking/IDE support
npm run typecheck
```

k6 itself is the `./bin/k6` binary (v2.4.0, macOS arm64, from Grafana's GitHub releases). The npm
scripts call it. If you install k6 globally (`brew install k6`), you can use `k6 run …` instead.

## Test types

| Script | Profile | Purpose |
|---|---|---|
| `npm run test:smoke` | 1 VU per journey, 2 iterations | Checks that the scripts and every endpoint contract work. Run this first. |
| `npm run test:load` | ramp to 1× `BASE_RATE`, hold 10m | Do we meet SLOs under normal traffic? |
| `npm run test:stress` | steps 1× → 4× | How does it degrade above normal, and does it recover? |
| `npm run test:spike` | sudden 8× burst | A joke going viral; Vercel cold starts |
| `npm run test:soak` | 1× for `SOAK_DURATION` (1h) | Drift, leaks, DB connection and quota exhaustion |
| `npm run test:breakpoint` | continuous ramp to 20× | Find the breaking point (aborts on thresholds) |

**Safety guard:** every profile except smoke **refuses to run against production** unless you
pass `-e CONFIRM_PROD=true`. Prefer a Vercel preview deployment or `localhost`. Load against
production costs serverless/DB quota and may trigger Vercel's DDoS protection.

```bash
./bin/k6 run -e CONFIRM_PROD=true src/tests/load.test.ts
./bin/k6 run -e BASE_URL=http://localhost:3000 -e SESSION_COOKIE_NAME=authjs.session-token src/tests/stress.test.ts
./bin/k6 run -e CONFIRM_PROD=true -e DURATION_SCALE=0.1 -e BASE_RATE=1 src/tests/load.test.ts  # quick dry-run
```

## Configuration (`-e KEY=value`)

| Variable | Default | Meaning |
|---|---|---|
| `BASE_URL` | production | Target origin |
| `BASE_RATE` | `5` | Iterations/second across all journeys at 1× load |
| `DURATION_SCALE` | `1` | Multiplies every stage duration (e.g. `0.1` for a dry-run) |
| `SOAK_DURATION` | `1h` | Soak hold time (`30m`, `4h`, …) |
| `CONFIRM_PROD` | `false` | Allows non-smoke profiles against production |
| `NO_THINK_TIME` | `false` | Disables the random `sleep` between actions |
| `SESSION_TOKEN` | — | Value of the `__Secure-authjs.session-token` cookie, which enables authenticated voting |
| `SESSION_COOKIE_NAME` | `__Secure-authjs.session-token` | Use `authjs.session-token` on plain-http localhost |

## Workload model

Each user journey is its own **open-model** scenario (`ramping-arrival-rate`), so arrivals
don't slow down when the server does. Traffic is split by `WORKLOAD_MIX` in
`src/config/profiles.ts`:

| Journey | Share | Requests |
|---|---|---|
| `browseFeed` | 45% | `GET /api/jokes`, following `nextCursor` for 1–4 pages; sometimes a bad cursor (expects 400) |
| `readJokePage` | 20% | `GET /` (SSR), `GET /joke/{id}` (SSR) |
| `viewProfile` | 15% | `GET /u/{id}`, `GET /api/users/{id}/jokes` (+ next page); sometimes an unknown user (expects 404) |
| `shareCard` | 10% | `GET /joke/{id}/opengraph-image`; sometimes an unknown joke (still 200 PNG) |
| `checkSession` | 7% | `GET /api/auth/session`, `/providers`, `/csrf` |
| `vote` | 3% | Anonymous: `POST …/vote`, which expects 401. With `SESSION_TOKEN`: a **toggle pair** (see below) |

`setup()` gets real joke and author IDs from the first 3 feed pages, so tests never depend on
hard-coded data.

**Authenticated voting doesn't change data.** The flow reads your current `myVote` (v), then sends v
(or `1` if you have no vote) twice. Under the toggle rules this always ends where it started. It
skips your own jokes, which would return 403. Keep `BASE_RATE` low with a real account: there is
only one session, and the SPEC plans a limit of 300 votes per hour.

## k6 best practices used

- **TypeScript, run natively** by k6, typed with `@types/k6`. Imports use explicit `.ts` extensions.
- **A thin entry file per test type.** Journeys, client, checks and config are shared modules.
- **`name` tags on every request** (`src/lib/endpoints.ts`): URLs with IDs and cursors are grouped,
  so metrics stay low-cardinality and each endpoint gets its own thresholds.
- **`expectedStatuses` per request**, so expected 400/401/404 responses don't count toward `http_req_failed`.
- **Thresholds as SLOs** (`src/config/thresholds.ts`): p95/p99 per endpoint, error rate and checks rate.
  `abortOnFail` with a delay stops runs that are clearly broken.
- **Checks on the contract, not just status:** JSON shape, ≤20 per batch, newest-first order,
  `Cache-Control: no-store`, and the doc's privacy rules (no email, no vote counts). A custom
  `api_contract_errors` rate counts 2xx responses that break the contract.
- **Custom metrics:** `feed_pagination_duration` (server time only), `feed_pages_loaded`,
  `jokes_received`, `votes_cast`.
- **Groups** per journey, **random think time**, a fresh cookie jar per request, and a descriptive
  `User-Agent` so you can filter test traffic out of Vercel analytics.
- **Open-model executors**, with VUs sized by Little's law.
- **`handleSummary`** prints the console summary and writes `reports/<test>-<timestamp>.json`.
  For an HTML dashboard use `npm run test:load:dashboard` (k6's built-in web dashboard export).

## Tuning

Latency budgets in `src/config/thresholds.ts` are starting guesses. Run `test:load` once as a
baseline, then set the budgets from what you observe. In the first smoke run, `/api/auth/session`
and some list calls had cold-start samples above 1s.

## Findings so far

- **Doc mismatch:** an anonymous `POST /api/jokes/{id}/vote` with an invalid body (e.g.
  `{"value":5}`) returns **400 `bad_request`**, but `docs/API.md` says the sign-in check comes first
  (so it should be 401). The check for this is left out of the load flow so the mismatch doesn't fail load runs.

## Layout

```
src/
  config/   env.ts (env vars, prod guard), profiles.ts (workload mix + stages), thresholds.ts
  lib/      api.ts (typed client), checks.ts, metrics.ts, setup.ts (seed data), summary.ts, types.ts
  flows/    one file per user journey
  tests/    *.test.ts entry points (options only) + _workload.ts (shared exports)
  types/    ambient type shims
reports/    JSON summaries / HTML dashboards (git-ignored)
```
