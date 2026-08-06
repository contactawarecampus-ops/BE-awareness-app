/**
 * API latency benchmark for manager before/after cache reports.
 *
 * Usage:
 *   BENCH_EMAIL=... BENCH_PASSWORD=... npm run bench:api -- --label=before
 *   BENCH_EMAIL=... BENCH_PASSWORD=... npm run bench:api -- --label=after
 *   npm run bench:api:compare -- --before=... --after=...
 *
 * Env:
 *   BENCH_BASE_URL   default http://localhost:3001/api
 *   BENCH_EMAIL / BENCH_PASSWORD  required for authenticated endpoints
 *   BENCH_ITERATIONS default 40
 *   BENCH_CONCURRENCY default 25
 *   BENCH_WARMUP default 5
 */
const fs = require('fs');
const path = require('path');

const BASE = (process.env.BENCH_BASE_URL || 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);
const ITERATIONS = Number(process.env.BENCH_ITERATIONS || 40);
const CONCURRENCY = Number(process.env.BENCH_CONCURRENCY || 25);
const WARMUP = Number(process.env.BENCH_WARMUP || 5);
const ARTIFACT_DIR = path.join(__dirname, 'artifacts');

function argValue(flag) {
  const prefix = `${flag}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  return undefined;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[idx];
}

function summarize(samples) {
  const ok = samples.filter((s) => s.ok);
  const times = ok.map((s) => s.ms).sort((a, b) => a - b);
  const errors = samples.length - ok.length;
  const sum = times.reduce((a, b) => a + b, 0);
  return {
    samples: samples.length,
    ok: ok.length,
    errors,
    errorRate: samples.length ? Number((errors / samples.length).toFixed(4)) : 1,
    avgMs: times.length ? Number((sum / times.length).toFixed(2)) : null,
    p50Ms: times.length ? Number(percentile(times, 50).toFixed(2)) : null,
    p95Ms: times.length ? Number(percentile(times, 95).toFixed(2)) : null,
    p99Ms: times.length ? Number(percentile(times, 99).toFixed(2)) : null,
    minMs: times.length ? Number(times[0].toFixed(2)) : null,
    maxMs: times.length ? Number(times[times.length - 1].toFixed(2)) : null,
  };
}

async function timedFetch(url, options = {}) {
  const t0 = performance.now();
  try {
    const res = await fetch(url, options);
    const body = await res.text();
    const ms = performance.now() - t0;
    return {
      ok: res.ok,
      status: res.status,
      ms,
      bytes: Buffer.byteLength(body),
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      ms: performance.now() - t0,
      bytes: 0,
      error: String(err?.message || err),
    };
  }
}

async function runSequential(name, fn, n) {
  const samples = [];
  for (let i = 0; i < n; i++) {
    samples.push(await fn());
  }
  return { name, mode: 'sequential', ...summarize(samples), samplesRaw: samples };
}

async function runConcurrent(name, fn, total, concurrency) {
  const samples = [];
  let i = 0;
  async function worker() {
    while (i < total) {
      const idx = i++;
      if (idx >= total) return;
      samples[idx] = await fn();
    }
  }
  const workers = Array.from(
    { length: Math.min(concurrency, total) },
    () => worker(),
  );
  const t0 = performance.now();
  await Promise.all(workers);
  const wallMs = performance.now() - t0;
  const summary = summarize(samples);
  return {
    name,
    mode: 'concurrent',
    concurrency,
    wallMs: Number(wallMs.toFixed(2)),
    throughputRps: Number(((summary.ok / wallMs) * 1000).toFixed(2)),
    ...summary,
  };
}

async function login() {
  const email = process.env.BENCH_EMAIL;
  const password = process.env.BENCH_PASSWORD;
  if (!email || !password) {
    throw new Error('Set BENCH_EMAIL and BENCH_PASSWORD for authenticated benches');
  }
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Login failed HTTP ${res.status}: ${JSON.stringify(json)}`);
  }
  const token = json.accessToken || json.access_token;
  if (!token) throw new Error('Login response missing accessToken');
  return token;
}

async function main() {
  const label = argValue('--label') || 'run';
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  const health = await timedFetch(`${BASE}/health`);
  if (!health.ok) {
    throw new Error(`API health check failed at ${BASE}/health (${health.status})`);
  }

  const token = await login();
  const auth = { Authorization: `Bearer ${token}` };

  const endpoints = [
    {
      key: 'student.resources',
      tier: 'static-content',
      call: () => timedFetch(`${BASE}/student/resources`, { headers: auth }),
    },
    {
      key: 'student.faq',
      tier: 'static-content',
      call: () => timedFetch(`${BASE}/student/faq`, { headers: auth }),
    },
    {
      key: 'student.dashboard',
      tier: 'per-user-hot',
      call: () => timedFetch(`${BASE}/student/dashboard`, { headers: auth }),
    },
    {
      key: 'student.lesson.m1-l1',
      tier: 'mixed-content-progress',
      call: () =>
        timedFetch(`${BASE}/student/lessons/m1-l1`, { headers: auth }),
    },
    {
      key: 'student.courses',
      tier: 'semi-static',
      call: () => timedFetch(`${BASE}/student/courses`, { headers: auth }),
    },
  ];

  console.log(`Warmup ${WARMUP}× per endpoint…`);
  for (const ep of endpoints) {
    for (let i = 0; i < WARMUP; i++) await ep.call();
  }

  const results = [];
  for (const ep of endpoints) {
    console.log(`Sequential ${ep.key} × ${ITERATIONS}`);
    const seq = await runSequential(ep.key, ep.call, ITERATIONS);
    results.push({ ...seq, tier: ep.tier, key: ep.key });

    console.log(
      `Concurrent ${ep.key} × ${ITERATIONS} (concurrency=${CONCURRENCY})`,
    );
    const conc = await runConcurrent(
      ep.key,
      ep.call,
      ITERATIONS,
      CONCURRENCY,
    );
    results.push({ ...conc, tier: ep.tier, key: ep.key });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const out = {
    meta: {
      label,
      capturedAt: new Date().toISOString(),
      baseUrl: BASE,
      iterations: ITERATIONS,
      concurrency: CONCURRENCY,
      warmup: WARMUP,
      note:
        'p50/p95/avg are successful responses only. Concurrent throughputRps uses wall clock.',
    },
    results,
  };

  const file = path.join(ARTIFACT_DIR, `bench-${label}-${stamp}.json`);
  const latest = path.join(ARTIFACT_DIR, `bench-${label}-latest.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2));
  fs.writeFileSync(latest, JSON.stringify(out, null, 2));

  console.log('\n=== Summary ===');
  for (const r of results) {
    console.log(
      `${r.mode.padEnd(11)} ${r.key.padEnd(24)} p50=${r.p50Ms}ms p95=${r.p95Ms}ms avg=${r.avgMs}ms` +
        (r.throughputRps != null ? ` rps=${r.throughputRps}` : '') +
        (r.errors ? ` errors=${r.errors}` : ''),
    );
  }
  console.log(`\nWrote ${file}`);
  console.log(`Latest  ${latest}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
