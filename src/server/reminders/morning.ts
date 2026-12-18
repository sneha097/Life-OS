import "server-only";
import { eq, isNull, or } from "drizzle-orm";

import { dateInTimeZone } from "@/core/dates";
import { isAbout } from "@/core/memory/recall";
import { describeMorning } from "@/core/morning";
import { asUser, type Database } from "@/server/db/as-user";
import { pushSubscriptions, settings } from "@/server/db/schema";
import type { SendPush } from "@/server/push/send";
import type { ServiceContext } from "@/server/services/context";
import { listDues } from "@/server/services/dues";
import { listShelf } from "@/server/services/memories";
import { pushToDevices } from "./deliver";

/**
 * Each morning, one notification per person with what's due that day, and
 * notes about the day such as a birthday. Runs from the daily job. Only
 * people with notifications on and Morning summary left on get one.
 */
export async function sendMorningSummaries(
  db: Database,
  push: SendPush,
  now: Date,
  timeZone: string,
): Promise<{ sent: number; failed: number }> {
  // System work: it reads only which users want a summary.
  const people = await db
    .selectDistinct({ userId: pushSubscriptions.userId })
    .from(pushSubscriptions)
    .leftJoin(settings, eq(settings.userId, pushSubscriptions.userId))
    .where(or(isNull(settings.userId), eq(settings.morningSummary, true)));

  let sent = 0;
  let failed = 0;
  for (const { userId } of people) {
    try {
      if (await sendOne({ db, userId, now, timeZone }, push)) sent += 1;
    } catch {
      failed += 1; // one person's dead phone mustn't stop the rest
    }
  }
  return { sent, failed };
}

async function sendOne(context: ServiceContext, push: SendPush) {
  const { db, userId, now, timeZone } = context;
  const today = dateInTimeZone(now, timeZone);

  const { summary, devices } = await asUser(db, userId, async (tx) => {
    const [dues, shelf, targets] = await Promise.all([
      listDues(tx, now),
      listShelf(tx, context),
      tx.select().from(pushSubscriptions),
    ]);
    const due = dues.filter(
      (item) => item.status === "pending" && item.dueOn <= today,
    );
    return {
      summary: describeMorning(
        due.map(({ title, amountPaise, dueOn }) => ({
          title,
          amountPaise,
          isLate: dueOn < today,
        })),
        shelf.filter((note) => isAbout(note, today)).map((note) => note.text),
      ),
      devices: targets,
    };
  });
  if (!summary) return false;

  return pushToDevices(db, userId, devices, push, {
    ...summary,
    tag: `morning-${today}`,
    url: "/home",
  });
}
