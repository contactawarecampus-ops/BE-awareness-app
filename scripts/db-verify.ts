/**
 * Verify production-critical schema against the checklist.
 * Exit 0 = ready for go-live with DB_SYNC=false.
 *
 * Usage: npm run db:verify
 */
import { createDbClient } from './db-client';
import {
  REQUIRED_COLUMNS,
  REQUIRED_INDEXES,
  REQUIRED_TABLES,
} from '../src/database/schema-checklist';

async function main() {
  const client = createDbClient();
  await client.connect();
  const failures: string[] = [];

  try {
    const tables = await client.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    const tableSet = new Set(tables.rows.map((r) => r.table_name));

    for (const table of REQUIRED_TABLES) {
      if (!tableSet.has(table)) {
        failures.push(`missing table: ${table}`);
      }
    }

    const columns = await client.query<{
      table_name: string;
      column_name: string;
    }>(
      `SELECT table_name, column_name
       FROM information_schema.columns
       WHERE table_schema = 'public'`,
    );
    const colSet = new Set(
      columns.rows.map((r) => `${r.table_name}.${r.column_name}`),
    );

    for (const { table, column } of REQUIRED_COLUMNS) {
      if (!colSet.has(`${table}.${column}`)) {
        failures.push(`missing column: ${table}.${column}`);
      }
    }

    const indexes = await client.query<{
      tablename: string;
      indexname: string;
    }>(
      `SELECT tablename, indexname
       FROM pg_indexes
       WHERE schemaname = 'public'`,
    );
    const indexSet = new Set(
      indexes.rows.map((r) => `${r.tablename}.${r.indexname}`),
    );

    for (const { table, index } of REQUIRED_INDEXES) {
      if (!indexSet.has(`${table}.${index}`)) {
        failures.push(`missing index: ${table}.${index}`);
      }
    }

    // Helpful env warnings (do not fail verify — deploy config is separate)
    const sync = process.env.DB_SYNC ?? 'false';
    const seed = process.env.SEED_ON_BOOT ?? 'false';
    if (sync === 'true') {
      console.warn(
        '⚠ DB_SYNC=true in this environment — set DB_SYNC=false for production.',
      );
    }
    if (seed === 'true') {
      console.warn(
        '⚠ SEED_ON_BOOT=true — set SEED_ON_BOOT=false for production.',
      );
    }

    if (failures.length > 0) {
      console.error('Schema verify FAILED:\n');
      for (const f of failures) console.error(`  ✗ ${f}`);
      console.error(
        `\n${failures.length} issue(s). Run: npm run db:migrate\nThen re-check: npm run db:verify`,
      );
      process.exit(1);
    }

    console.log('Schema verify PASSED');
    console.log(`  tables checked:  ${REQUIRED_TABLES.length}`);
    console.log(`  columns checked: ${REQUIRED_COLUMNS.length}`);
    console.log(`  indexes checked: ${REQUIRED_INDEXES.length}`);
    console.log('Ready for DB_SYNC=false go-live.');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('\nDB VERIFY FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
