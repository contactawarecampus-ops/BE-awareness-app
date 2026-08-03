/**
 * Apply ordered SQL files under scripts/sql/migrations/.
 * Tracks applied versions in schema_migrations (idempotent).
 *
 * Usage: npm run db:migrate
 */
import { readdir, readFile } from 'fs/promises';
import { join, resolve } from 'path';
import { createDbClient } from './db-client';

const MIGRATIONS_DIR = resolve(__dirname, 'sql/migrations');

async function ensureMigrationsTable(client: ReturnType<typeof createDbClient>) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

async function listMigrationFiles(): Promise<string[]> {
  const files = await readdir(MIGRATIONS_DIR);
  return files
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

async function main() {
  const client = createDbClient();
  await client.connect();
  try {
    await ensureMigrationsTable(client);
    const files = await listMigrationFiles();
    if (files.length === 0) {
      console.log('No migration files found.');
      return;
    }

    const applied = await client.query<{ id: string }>(
      'SELECT id FROM schema_migrations ORDER BY id',
    );
    const appliedSet = new Set(applied.rows.map((r) => r.id));

    let ran = 0;
    for (const file of files) {
      if (appliedSet.has(file)) {
        console.log(`· skip ${file} (already applied)`);
        continue;
      }
      const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8');
      console.log(`→ apply ${file}`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (id) VALUES ($1)',
          [file],
        );
        await client.query('COMMIT');
        ran += 1;
        console.log(`✓ ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }

    console.log(
      ran === 0
        ? '\nAll migrations already applied.'
        : `\nApplied ${ran} migration(s).`,
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('\nDB MIGRATE FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
