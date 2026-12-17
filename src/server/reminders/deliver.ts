import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { authUsers } from "drizzle-orm/supabase";

import { formatDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { formatTime } from "@/core/times";
import { asUser, type Database } from "@/server/db/as-user";
import { obligations, reminders } from "@/server/db/schema";
import type { ReminderMessage } from "./queue";

export interface Email {
  to: string;
  subject: string;
  text: string;
  /** Stops the same reminder from being emailed twice. */
  idempotencyKey: string;
}

export type SendEmail = (email: Email) => Promise<void>;

/**
 * Sends one reminder. Paid bills are skipped here, so paying a bill never has
 * to cancel anything. If the email fails this throws, and QStash tries again.
 */
export async function deliverReminder(
  db: Database,
  { userId, reminderId }: ReminderMessage,
  send: SendEmail,
  siteUrl: string,
  now: Date,
): Promise<"sent" | "skipped"> {
  const [reminder] = await asUser(db, userId, (tx) =>
    tx
      .select({
        title: obligations.title,
        amountPaise: obligations.amountPaise,
        dueOn: obligations.dueOn,
        dueTime: obligations.dueTime,
        status: obligations.status,
      })
      .from(reminders)
      .innerJoin(obligations, eq(obligations.id, reminders.obligationId))
      .where(and(eq(reminders.id, reminderId), isNull(reminders.handledAt))),
  );
  if (!reminder) return "skipped"; // already handled, or undone

  // Signed-in users can't read auth.users, so this one lookup is system work.
  const [user] = await db
    .select({ email: authUsers.email })
    .from(authUsers)
    .where(eq(authUsers.id, userId));

  const shouldSend = reminder.status === "pending" && Boolean(user?.email);
  if (shouldSend) {
    await send({
      to: user.email!,
      idempotencyKey: reminderId,
      ...writeEmail(reminder, siteUrl),
    });
  }
  await asUser(db, userId, (tx) =>
    tx
      .update(reminders)
      .set({ handledAt: now })
      .where(eq(reminders.id, reminderId)),
  );
  return shouldSend ? "sent" : "skipped";
}

function writeEmail(
  due: {
    title: string;
    amountPaise: number | null;
    dueOn: string;
    dueTime: string | null;
  },
  siteUrl: string,
): Pick<Email, "subject" | "text"> {
  const name = [due.title, due.amountPaise && formatPaise(due.amountPaise)]
    .filter(Boolean)
    .join(", ");
  const when = [formatDate(due.dueOn), due.dueTime && formatTime(due.dueTime)]
    .filter(Boolean)
    .join(" at ");
  return {
    subject: `${name}: ${when}`,
    text: `${name}\nDue ${when}\n\nMark it done: ${siteUrl}/bills\n`,
  };
}
