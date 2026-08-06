# API latency bench (before/after)

```bash
BENCH_EMAIL='…' BENCH_PASSWORD='…' npm run bench:api -- --label=before
BENCH_EMAIL='…' BENCH_PASSWORD='…' npm run bench:api -- --label=after
npm run bench:api:compare
```

Artifacts land in `scripts/bench/artifacts/` (gitignored). Sequential p50/p95 are the slide metrics; concurrent can hit Nest throttles.

Env: `BENCH_BASE_URL`, `BENCH_ITERATIONS`, `BENCH_CONCURRENCY`, `BENCH_WARMUP`.
