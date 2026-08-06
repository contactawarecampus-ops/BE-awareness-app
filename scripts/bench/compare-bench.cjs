/**
 * Compare two bench JSON artifacts into a manager-ready markdown + JSON report.
 *
 * Usage:
 *   node scripts/bench/compare-bench.mjs \
 *     --before=scripts/bench/artifacts/bench-before-latest.json \
 *     --after=scripts/bench/artifacts/bench-after-latest.json
 */
const fs = require('fs');
const path = require('path');

function argValue(flag) {
  const prefix = `${flag}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  return undefined;
}

function improvement(before, after) {
  if (before == null || after == null || before === 0) return null;
  return Number((((before - after) / before) * 100).toFixed(1));
}

function rowKey(r) {
  return `${r.key}::${r.mode}`;
}

function main() {
  const beforePath =
    argValue('--before') ||
    path.join(__dirname, 'artifacts/bench-before-latest.json');
  const afterPath =
    argValue('--after') ||
    path.join(__dirname, 'artifacts/bench-after-latest.json');

  const before = JSON.parse(fs.readFileSync(beforePath, 'utf8'));
  const after = JSON.parse(fs.readFileSync(afterPath, 'utf8'));

  const afterMap = new Map(after.results.map((r) => [rowKey(r), r]));
  const rows = [];

  for (const b of before.results) {
    const a = afterMap.get(rowKey(b));
    if (!a) continue;
    rows.push({
      endpoint: b.key,
      tier: b.tier,
      mode: b.mode,
      before: {
        p50Ms: b.p50Ms,
        p95Ms: b.p95Ms,
        avgMs: b.avgMs,
        throughputRps: b.throughputRps ?? null,
        errors: b.errors,
      },
      after: {
        p50Ms: a.p50Ms,
        p95Ms: a.p95Ms,
        avgMs: a.avgMs,
        throughputRps: a.throughputRps ?? null,
        errors: a.errors,
      },
      delta: {
        p50ImprovementPct: improvement(b.p50Ms, a.p50Ms),
        p95ImprovementPct: improvement(b.p95Ms, a.p95Ms),
        avgImprovementPct: improvement(b.avgMs, a.avgMs),
        throughputImprovementPct:
          b.throughputRps != null &&
          a.throughputRps != null &&
          b.throughputRps !== 0
            ? Number(
                (
                  ((a.throughputRps - b.throughputRps) / b.throughputRps) *
                  100
                ).toFixed(1),
              )
            : null,
      },
    });
  }

  const phase =
    argValue('--phase') || 'Phase 1a — content cache (resources + FAQ)';

  const md = [];
  md.push(`# Cache performance report — ${phase}`);
  md.push('');
  md.push(`- **Before captured:** ${before.meta.capturedAt} (\`${before.meta.label}\`)`);
  md.push(`- **After captured:** ${after.meta.capturedAt} (\`${after.meta.label}\`)`);
  md.push(`- **Base URL:** ${before.meta.baseUrl}`);
  md.push(
    `- **Load profile:** ${before.meta.iterations} iterations, concurrency ${before.meta.concurrency}, warmup ${before.meta.warmup}`,
  );
  md.push('');
  md.push('## Why this matters for Monday (≈10k students)');
  md.push('');
  md.push(
    'Static content endpoints (FAQ / resources) are hit by every learner who opens Help/Resources. Without a content cache, each hit queries Postgres through the Supabase pooler. Caching removes those repeat DB reads on a single API instance.',
  );
  md.push('');
  md.push('## Results');
  md.push('');
  md.push(
    '| Endpoint | Mode | Before p50 | After p50 | p50 Δ | Before p95 | After p95 | p95 Δ | RPS Δ |',
  );
  md.push('|---|---|---:|---:|---:|---:|---:|---:|---:|');
  for (const r of rows) {
    const fmt = (v) => (v == null ? '—' : `${v}%`);
    md.push(
      `| \`${r.endpoint}\` | ${r.mode} | ${r.before.p50Ms}ms | ${r.after.p50Ms}ms | ${fmt(r.delta.p50ImprovementPct)} | ${r.before.p95Ms}ms | ${r.after.p95Ms}ms | ${fmt(r.delta.p95ImprovementPct)} | ${fmt(r.delta.throughputImprovementPct)} |`,
    );
  }
  md.push('');
  md.push('## How to read this');
  md.push('');
  md.push(
    '- Positive p50/p95 Δ = faster. Formula: (before − after) / before.',
  );
  md.push(
    '- Positive RPS Δ = more throughput under the same concurrent load.',
  );
  md.push(
    '- Prefer sequential rows for slides; concurrent can hit Nest rate limits (429 → errors).',
  );
  md.push('');
  md.push('## Next phases (planned)');
  md.push('');
  md.push('1. Short TTL student dashboard snapshot + invalidate on mutate');
  md.push('2. Redis when running multiple API instances');
  md.push('');

  const outJson = {
    phase,
    beforeMeta: before.meta,
    afterMeta: after.meta,
    rows,
  };

  const outDir = path.join(__dirname, 'artifacts');
  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'compare-latest.json');
  const mdPath = path.join(outDir, 'compare-latest.md');
  fs.writeFileSync(jsonPath, JSON.stringify(outJson, null, 2));
  fs.writeFileSync(mdPath, md.join('\n'));
  console.log(md.join('\n'));
  console.log(`\nWrote ${mdPath}`);
  console.log(`Wrote ${jsonPath}`);
}

main();
