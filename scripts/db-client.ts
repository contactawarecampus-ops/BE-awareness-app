import { config as loadEnv } from 'dotenv';
import { Client } from 'pg';
import { resolve } from 'path';

loadEnv({ path: resolve(process.cwd(), '.env'), quiet: true });

function isLocalDbHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '::1'
  );
}

export function createDbClient(): Client {
  const host = process.env.DB_HOST ?? 'localhost';
  const isLocal = isLocalDbHost(host);
  return new Client({
    host,
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: process.env.DB_NAME ?? 'awarecampus',
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
}
