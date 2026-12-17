import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import { DEFAULT_TIME_ZONE } from "@/core/dates";
import type { Database } from "@/server/db/as-user";
import * as schema from "@/server/db/schema";
import type { ServiceContext } from "@/server/services/context";

/** The parts of a Supabase project that our migrations expect. */
const SUPABASE_STUB = `
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(
      current_setting('request.jwt.claims', true)::jsonb ->> 'sub', ''
    )::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated;
`;

/** Real Postgres running in memory, with our real migrations applied. */
export async function createTestDb() {
  const client = new PGlite();
  await client.exec(SUPABASE_STUB);
  const db = drizzle(client, { schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: "drizzle" });

  return {
    db: db as unknown as Database,
    close: () => client.close(),
    async createUser(now = "2026-12-16T12:00:00Z"): Promise<ServiceContext> {
      const userId = crypto.randomUUID();
      await client.query("insert into auth.users (id) values ($1)", [userId]);
      return {
        db: db as unknown as Database,
        userId,
        now: new Date(now),
        timeZone: DEFAULT_TIME_ZONE,
      };
    },
  };
}
