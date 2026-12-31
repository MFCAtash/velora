// Calibrated read-heavy load profile for VELORA's public catalog path.
//
// Why arrival-rate (RPS) instead of VU ramp: public pages and the API are read-dominated, so
// the meaningful capacity target is requests/second, not concurrent users. Stages ramp to
// VELORA_LOAD_RPS (default 20 rps), hold, then ramp down. Thresholds are deliberately
// conservative defaults and are expected to be tightened from the staging baseline recorded in
// docs/operations/load-testing.md:
//   k6 run tools/perf/k6/load.js
//   VELORA_BASE_URL=https://staging.example VELORA_LOAD_RPS=50 VELORA_LOAD_HOLD=5m k6 run tools/perf/k6/load.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const base = (__ENV.VELORA_BASE_URL || 'http://localhost:5080').replace(/\/$/, '');
const targetRps = Math.max(1, Number(__ENV.VELORA_LOAD_RPS || 20));
const hold = __ENV.VELORA_LOAD_HOLD || '2m';
const rampDown = __ENV.VELORA_LOAD_RAMP_DOWN || '30s';

const catalogListDuration = new Trend('catalog_list_duration', true);
const catalogSearchDuration = new Trend('catalog_search_duration', true);
const catalogDetailDuration = new Trend('catalog_detail_duration', true);
const catalogSuggestDuration = new Trend('catalog_suggest_duration', true);

export const options = {
  scenarios: {
    read_mix: {
      executor: 'ramping-arrival-rate',
      startRate: Math.max(1, Math.round(targetRps / 4)),
      timeUnit: '1s',
      preAllocatedVUs: Math.max(10, targetRps * 2),
      maxVUs: Math.max(20, targetRps * 5),
      stages: [
        { duration: '30s', target: targetRps },
        { duration: hold, target: targetRps },
        { duration: rampDown, target: 0 }
      ]
    }
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    http_req_duration: ['p(95)<800', 'p(99)<1500'],
    catalog_list_duration: ['p(95)<600', 'p(99)<1200'],
    catalog_search_duration: ['p(95)<500', 'p(99)<1000'],
    catalog_detail_duration: ['p(95)<400', 'p(99)<900'],
    catalog_suggest_duration: ['p(95)<300', 'p(99)<700']
  }
};

function get(path, tag) {
  const response = http.get(`${base}${path}`, { tags: { endpoint: tag } });
  check(response, {
    [`${tag} is 200`]: (r) => r.status === 200,
    [`${tag} is json`]: (r) => (r.headers['Content-Type'] || '').includes('application/json')
  });
  return response;
}

export default function () {
  // Weighted read mix approximating a public session: browse -> search -> detail -> suggest.
  const roll = Math.random();
  if (roll < 0.3) {
    const response = get('/api/v1/catalog/vehicles?page=1&pageSize=12', 'list');
    catalogListDuration.add(response.timings.duration);

    // Occasionally follow a detail link from the listing when the catalog has vehicles.
    if (Math.random() < 0.35 && response.status === 200) {
      const body = response.json();
      const first = body && Array.isArray(body.items) ? body.items[0] : null;
      if (first && typeof first.id === 'string') {
        const detail = http.get(`${base}/api/v1/catalog/vehicles/${first.id}`, {
          tags: { endpoint: 'detail' }
        });
        catalogDetailDuration.add(detail.timings.duration);
        check(detail, { 'detail is 200': (r) => r.status === 200 });
      }
    }
  } else if (roll < 0.6) {
    const response = get('/api/v1/catalog/vehicles?page=1&pageSize=12&search=bmw', 'search');
    catalogSearchDuration.add(response.timings.duration);
  } else if (roll < 0.8) {
    const response = get('/api/v1/catalog/vehicles/search/suggestions?q=bmw&limit=8', 'suggest');
    catalogSuggestDuration.add(response.timings.duration);
  } else if (roll < 0.9) {
    const response = get('/api/v1/catalog/brands?page=1&pageSize=20', 'brands');
    catalogListDuration.add(response.timings.duration);
  } else {
    const response = http.get(`${base}/health/live`, { tags: { endpoint: 'health' } });
    check(response, { 'live is 200': (r) => r.status === 200 });
  }

  sleep(0.1);
}
