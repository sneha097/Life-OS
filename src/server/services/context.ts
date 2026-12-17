import "server-only";
import { DEFAULT_TIME_ZONE } from "@/core/dates";
import { requireUser } from "@/server/auth/session";
import type { Database } from "@/server/db/as-user";
import { getDb } from "@/server/db/client";

/** What every service needs. Tests pass their own database and clock. */
export interface ServiceContext {
  db: Database;
  userId: string;
  now: Date;
  timeZone: string;
}

export async function getServiceContext(): Promise<ServiceContext> {
  const user = await requireUser();
  return {
    db: getDb(),
    userId: user.id,
    now: new Date(),
    timeZone: DEFAULT_TIME_ZONE,
  };
}
