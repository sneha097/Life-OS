import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import { DEFAULT_TIME_ZONE } from "@/core/dates";
import type { Database } from "@/server/db/as-user";
import * as schema from "@/server/db/schema";
import type { ServiceContext } from "@/server/services/context";

/** The parts of a Supabase project that our migrations expect. */
const SUPABASE_STUB = `
  create schema extensions;
  set search_path to public, extensions;
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(
      current_setting('request.jwt.claims', true)::jsonb ->> 'sub', ''
    )::uuid
  $$;
  grant usage on schema auth, public, extensions to anon, authenticated;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[]
    language sql immutable as $$ select string_to_array(name, '/') $$;
  grant usage on schema storage to authenticated;
  grant all on storage.objects to authenticated;
`;

/** Real Postgres running in memory, with our real migrations applied. */
export async function createTestDb() {
  const client = new PGlite({ extensions: { vector } });
  await client.exec(SUPABASE_STUB);
  const db = drizzle(client, { schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: "drizzle" });

  return {
    db: db as unknown as Database,
    close: () => client.close(),
    async createUser(now = "2026-12-16T12:00:00Z"): Promise<ServiceContext> {
      const userId = crypto.randomUUID();
      await client.query("insert into auth.users values ($1, $2)", [
        userId,
        `${userId}@example.com`,
      ]);
      return {
        db: db as unknown as Database,
        userId,
        now: new Date(now),
        timeZone: DEFAULT_TIME_ZONE,
      };
    },
  };
}
