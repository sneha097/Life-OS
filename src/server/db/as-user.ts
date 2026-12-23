import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { z } from "zod";

import type * as schema from "./schema";

/** Works for both Supabase (postgres-js) and the in-memory test database. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * Runs queries as the signed-in user, so row-level security applies.
 *
 * The app connects as a powerful database user that skips RLS. Every query on
 * user data must go through here. Both settings end with the transaction, so
 * they can't leak to the next request that uses the same connection.
 * Neither can the time limit.
 */
export function asUser<T>(
  db: Database,
  userId: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  // This goes into the SQL as text, so make sure it's really an id.
  const sub = z.uuid().parse(userId);
  const claims = JSON.stringify({ sub, role: "authenticated" });

  return db.transaction(async (tx) => {
    // One statement with no parameters takes a single trip to the database.
    // With parameters, the driver makes a second trip to look up their types.
    await tx.execute(
      sql.raw(
        `select set_config('request.jwt.claims', '${claims}', true), ` +
          `set_config('role', 'authenticated', true), ` +
          // A stuck query gives up instead of holding a connection forever.
          `set_config('statement_timeout', '8s', true)`,
      ),
    );
    return work(tx);
  });
}
