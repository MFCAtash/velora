# Load Testing (read path)

VELORA's public catalog is read-dominated, so the load profile targets requests per second (RPS),
not concurrent-user counts. Two runnable paths share the same public read mix:

| Path | When to use | Command |
|---|---|---|
| `tools/perf/k6/load.js` | Staging / CI dispatch; arrival-rate calibrated | `VELORA_BASE_URL=https://staging.example VELORA_LOAD_RPS=50 VELORA_LOAD_HOLD=5m pnpm perf:load` |
| `tools/perf/load-probe.mjs` | Local or any environment without a k6 binary; same mix, p50/p75/p95/p99, error rate, RPS, JSON artifact | `pnpm perf:probe -- --base http://127.0.0.1:5080 --duration 15 --concurrency 8 --out artifacts/perf/load-probe.json` |

The existing `tools/perf/k6/smoke.js` (`pnpm perf:smoke`) remains the short CI/nightly smoke check.

## Read mix

Every request is unauthenticated and only touches public endpoints:

- `GET /api/v1/catalog/vehicles?page=1&pageSize=12` (list, weighted 30%, 35% of those follow the
  first item's detail URL)
- `GET /api/v1/catalog/vehicles?page=1&pageSize=12&search=bmw` (search, 30%)
- `GET /api/v1/catalog/vehicles/search/suggestions?q=bmw&limit=8` (suggest, 20%)
- `GET /api/v1/catalog/brands?page=1&pageSize=20` (brands, 10%)
- `GET /health/live` (health, 10%)

`load-probe.mjs` reads the catalog listing once during warm-up to find a real vehicle id. If the
catalog is empty, it skips the detail follow-up rather than inventing an id.

## Thresholds

Conservative defaults are shared by k6 and `tools/perf/load-probe.mjs`
(`tools/perf/lib/load-metrics.mjs`):

| Metric | Limit |
|---|---|
| `http_req_failed` / overall error rate | `< 1%` |
| checks passed | `> 99%` |
| overall p95 / p99 | `< 800 ms` / `< 1500 ms` |
| list p95 / p99 | `< 600 ms` / `< 1200 ms` |
| search p95 / p99 | `< 500 ms` / `< 1000 ms` |
| detail p95 / p99 | `< 400 ms` / `< 900 ms` |
| suggest p95 / p99 | `< 300 ms` / `< 700 ms` |

`load-probe.mjs` accepts `--p95`, `--p99`, `--error-rate` so a staging baseline can tighten the
gates without editing source. Exit code `0` means all rules passed, `1` means a threshold failed,
`2` means configuration/connection error.

## CI / nightly

`.github/workflows/nightly.yml` always runs the k6 smoke profile and exposes a manual
`workflow_dispatch` boolean `load_profile` that runs the calibrated `load.js` profile at 10 RPS for
45 seconds, uploading `artifacts/k6/load-summary.json`. The nightly workflow has not yet been
observed running on GitHub `HEAD`.

## Recorded local probe

Date: 2026-12-31 (local Windows development host, local API on `http://127.0.0.1:5080` with the
local PostgreSQL database and a small seed catalog). This is a tooling sanity check only — it is
**not** a staging capacity baseline.

| Metric | Measured |
|---|---|
| Requests / duration / concurrency | 13,787 / 15 s / 8 |
| Throughput | 918.63 req/s |
| Errors | 0 (0%) |
| p50 / p75 / p95 / p99 / max | 9.77 / 12.17 / 14.27 / 17.53 / 126 ms |
| Thresholds | PASS (p95, p99, error rate) |

Endpoint p95: list 9.48 ms, search 15.18 ms, suggest 15.64 ms, detail 5.67 ms, brands 4.91 ms,
health 1.54 ms.

## Still required before a capacity claim

- Run the calibrated k6 profile against staging with a realistic catalog/DB volume and record
  RPS, saturation, p50/p75/p95/p99, error rate and host metrics in this document.
- Tune the default RPS/hold stages and thresholds from that baseline, and add a regression budget.
- Exercise the `workflow_dispatch` `load_profile` path once on GitHub and confirm the uploaded
  artifact.
