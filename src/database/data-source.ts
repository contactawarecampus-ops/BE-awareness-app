/**
 * TypeORM DataSource for CLI migrations (optional; prefer `npm run db:migrate`
 * for the idempotent SQL pack under scripts/sql/migrations/).
 *
 * Usage:
 *   npx typeorm-ts-node-commonjs migration:run -d src/database/data-source.ts
 */
import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { resolve } from 'path';
import { isLocalDbHost } from './db-host.util';

loadEnv({ path: resolve(process.cwd(), '.env'), quiet: true });

const host = process.env.DB_HOST ?? 'localhost';
const isLocal = isLocalDbHost(host);

export default new DataSource({
  type: 'postgres',
  host,
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'awarecampus',
  ssl: isLocal ? undefined : { rejectUnauthorized: false },
  entities: [resolve(__dirname, '../entities/**/*.{ts,js}')],
  migrations: [resolve(__dirname, 'migrations/*.{ts,js}')],
  synchronize: false,
});
