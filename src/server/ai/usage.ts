import "server-only";
import { lt, sql } from "drizzle-orm";

import { addDays, dateInTimeZone } from "@/core/dates";
import type { AiExtractor } from "@/core/extraction/extract";
import type { Database } from "@/server/db/as-user";
import { aiUsage } from "@/server/db/schema";
import type { ServiceContext } from "@/server/services/context";
import type { AiBillReader } from "./read-bill-with-ai";

/**
 * What one person may ask of the AI each day. Past a limit, LIFE OS falls
 * back to its own rules: nothing is lost, it's just read less cleverly.
 */
export const DAILY_LIMITS = {
  /** Messages the rules couldn't read. */
  read: 50,
  /** Bill photos. */
  bill: 10,
  /** Smart search answers. */
  ask: 30,
  /** Notes given a vector for Smart search. */
  index: 300,
} as const;

export type AiKind = keyof typeof DAILY_LIMITS;

/** Shown when a limit stops something the user asked for. */
export const LIMIT_REACHED = "AiLimitReached";

/**
 * Counts `amount` requests and says whether they're allowed. Runs as the
 * server, not the user, so nobody can change their own count.
 */
export async function takeAiTurn(
  context: ServiceContext,
  kind: AiKind,
  amount = 1,
): Promise<boolean> {
  const { db, userId, now, timeZone } = context;
  const day = dateInTimeZone(now, timeZone);
  const [row] = await db
    .insert(aiUsage)
    .values({ userId, day, kind, count: amount })
    .onConflictDoUpdate({
      target: [aiUsage.userId, aiUsage.day, aiUsage.kind],
      set: { count: sql`${aiUsage.count} + ${amount}` },
    })
    .returning({ count: aiUsage.count });
  return row.count <= DAILY_LIMITS[kind];
}

/** The AI reader, but only while today's limit lasts. */
export function limitedExtractor(
  context: ServiceContext,
  extractor: AiExtractor | null,
): AiExtractor | null {
  if (!extractor) return null;
  return async (message) => {
    if (!(await takeAiTurn(context, "read"))) throw limitError();
    return extractor(message);
  };
}

/** The AI bill reader, but only while today's limit lasts. */
export function limitedBillReader(
  context: ServiceContext,
  reader: AiBillReader | null,
): AiBillReader | null {
  if (!reader) return null;
  return async (bytes, type) => {
    if (!(await takeAiTurn(context, "bill"))) throw limitError();
    return reader(bytes, type);
  };
}

/** Counts are only needed for today, so older ones are cleared daily. */
export async function clearOldUsage(db: Database, now: Date): Promise<void> {
  const weekAgo = addDays(dateInTimeZone(now, "UTC"), -7);
  await db.delete(aiUsage).where(lt(aiUsage.day, weekAgo));
}

function limitError(): Error {
  const error = new Error("Today's AI limit is used up");
  error.name = LIMIT_REACHED;
  return error;
}
