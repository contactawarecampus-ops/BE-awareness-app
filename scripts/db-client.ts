import { config as loadEnv } from 'dotenv';
import { Client } from 'pg';
import { resolve } from 'path';

loadEnv({ path: resolve(process.cwd(), '.env'), quiet: true });

export function createDbClient(): Client {
  const host = process.env.DB_HOST ?? 'localhost';
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  return new Client({
    host,
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: process.env.DB_NAME ?? 'awarecampus',
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
}
