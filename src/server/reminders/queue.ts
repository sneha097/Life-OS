import "server-only";
import { and, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";

import type { Database } from "@/server/db/as-user";
import { reminders } from "@/server/db/schema";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/**
 * QStash's free plan holds a message for 7 days at most, and bills are often
 * due later than that. So a reminder waits in the database until it's close,
 * and a daily job hands it over. 6 days leaves room for a missed run.
 */
const QUEUE_AHEAD_MS = 6 * DAY_MS;
/** Anything older is too late to be useful. */
const GIVE_UP_AFTER_MS = 2 * DAY_MS;
const RETRY_AFTER_MS = 12 * HOUR_MS;

export interface ReminderMessage {
  userId: string;
  reminderId: string;
}

export type Publish = (
  message: ReminderMessage,
  deliverAt: Date,
) => Promise<void>;

/**
 * Hands upcoming reminders to QStash. Safe to run at any time: each reminder is
 * claimed once, and one that was never delivered is picked up again. This is
 * system work, so it doesn't use asUser. It only ever reads ids and times.
 */
export async function queueReminders(
  db: Database,
  publish: Publish,
  now: Date,
  onlyUserId?: string,
): Promise<{ queued: number; failed: number }> {
  const ago = (ms: number) => new Date(now.getTime() - ms);

  const claimed = await db
    .update(reminders)
    .set({ queuedAt: now })
    .where(
      and(
        isNull(reminders.handledAt),
        lt(reminders.remindAt, new Date(now.getTime() + QUEUE_AHEAD_MS)),
        gt(reminders.remindAt, ago(GIVE_UP_AFTER_MS)),
        or(
          isNull(reminders.queuedAt),
          and(
            lt(reminders.remindAt, ago(HOUR_MS)),
            lt(reminders.queuedAt, ago(RETRY_AFTER_MS)),
          ),
        ),
        onlyUserId ? eq(reminders.userId, onlyUserId) : undefined,
      ),
    )
    .returning({
      reminderId: reminders.id,
      userId: reminders.userId,
      remindAt: reminders.remindAt,
    });

  const results = await Promise.allSettled(
    claimed.map(({ reminderId, userId, remindAt }) =>
      publish({ reminderId, userId }, remindAt),
    ),
  );
  const failed = claimed
    .filter((_, index) => results[index].status === "rejected")
    .map((reminder) => reminder.reminderId);
  if (failed.length > 0) {
    await db
      .update(reminders)
      .set({ queuedAt: null })
      .where(inArray(reminders.id, failed));
  }
  return { queued: claimed.length - failed.length, failed: failed.length };
}
