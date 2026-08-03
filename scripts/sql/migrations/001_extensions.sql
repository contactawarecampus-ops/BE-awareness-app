-- Ensure UUID helpers exist (Supabase / modern Postgres usually have these).
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
