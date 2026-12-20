import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { serverEnv } from "@/server/env";
import type { Database } from "./as-user";
import * as schema from "./schema";

// Reused across hot reloads, so development doesn't run out of connections.
const globalStore = globalThis as unknown as { lifeOsDb?: Database };

export function getDb(): Database {
  if (!globalStore.lifeOsDb) {
    const connection = postgres(serverEnv().DATABASE_URL, {
      max: 5,
      // Reconnecting costs several trips, so keep a quiet connection a while.
      idle_timeout: 60,
      connect_timeout: 10,
      prepare: false, // Supabase's transaction pooler has no prepared statements
      // Skips a query for array types on every new connection: none are used.
      fetch_types: false,
    });
    globalStore.lifeOsDb = drizzle(connection, {
      schema,
      casing: "snake_case",
    });
  }
  return globalStore.lifeOsDb;
}
