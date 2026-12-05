// k6 smoke/load profile for the API. Run against staging or `docker compose --profile app up`.
//   k6 run tools/perf/k6/smoke.js
//   VELORA_BASE_URL=https://staging.example k6 run tools/perf/k6/smoke.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const base = __ENV.VELORA_BASE_URL || 'http://localhost:5080';

export const options = {
  scenarios: {
    smoke: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '30s', target: 10 },
        { duration: '1m', target: 20 },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{expected_response:true}': ['p(95)<500', 'p(99)<1200'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const health = http.get(`${base}/health/live`);
  check(health, { 'live is 200': (r) => r.status === 200 });

  const brands = http.get(`${base}/api/v1/catalog/brands?page=1&pageSize=20`);
  check(brands, {
    'brands is 200': (r) => r.status === 200,
    'brands is json': (r) => (r.headers['Content-Type'] || '').includes('application/json'),
  });

  const firstPage = brands.json();
  if (firstPage && Array.isArray(firstPage.items) && firstPage.items.length > 0) {
    const id = firstPage.items[0].id;
    const detail = http.get(`${base}/api/v1/catalog/brands/${id}`);
    check(detail, { 'brand detail is 200': (r) => r.status === 200 });
  }

  sleep(0.5);
}
