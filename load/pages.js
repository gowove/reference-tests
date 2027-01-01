// The reference app's load test (decision 0013). The same script runs against
// both apps, so the comparison uses identical load.
//
// k6 run -e BASE_URL=http://localhost:3000 -e VUS=20 -e DURATION=30s load/pages.js

import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Codes and regions come from the countries API's built data.
const countries = JSON.parse(open('../data/answers/countries.json')).body.map((c) => c.code);
const regions = ['africa', 'americas', 'antarctic', 'asia', 'europe', 'oceania'];
const about = ['/about', '/about/data', '/about/data/sources'];

export const options = {
  scenarios: {
    pages: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS || 20),
      duration: __ENV.DURATION || '30s',
    },
  },
  // Correctness, not speed: speed budgets are ratios against Nuxt (decision 0036),
  // checked by the runner.
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const pick = (items) => items[Math.floor(Math.random() * items.length)];

// One visit: the pages a visitor sees in sequence. PHASE=1 stays on the pages
// phase 1 builds.
const phase = Number(__ENV.PHASE || 3);

export default function () {
  const paths = ['/', '/countries', `/countries/${pick(countries)}`];
  if (phase >= 2) paths.push(`/regions/${pick(regions)}`, pick(about));
  for (const path of paths) {
    const response = http.get(`${BASE_URL}${path}`, {
      tags: { page: path.split('/')[1] || 'home' },
    });
    check(response, { 'status is 200': (r) => r.status === 200 });
  }
}
