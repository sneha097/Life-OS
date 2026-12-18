import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { authUsers } from "drizzle-orm/supabase";

import { formatDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { formatTime } from "@/core/times";
import { asUser, type Database } from "@/server/db/as-user";
import { obligations, pushSubscriptions, reminders } from "@/server/db/schema";
import type { Notification, PushTarget, SendPush } from "@/server/push/send";
import type { ReminderMessage } from "./queue";

export interface Email {
  to: string;
  subject: string;
  text: string;
  /** Stops the same reminder from being emailed twice. */
  idempotencyKey: string;
}

export type SendEmail = (email: Email) => Promise<void>;

/** Each is null when it isn't set up. */
export interface Channels {
  push: SendPush | null;
  email: SendEmail | null;
}

/**
 * Sends one reminder: to the user's phones if they turned on notifications,
 * and otherwise by email. Finished bills are skipped here, so paying one never
 * has to cancel anything. If sending fails this throws, and QStash tries again.
 */
export async function deliverReminder(
  db: Database,
  { userId, reminderId }: ReminderMessage,
  channels: Channels,
  siteUrl: string,
  now: Date,
): Promise<"sent" | "skipped"> {
  const { reminder, devices } = await asUser(db, userId, async (tx) => {
    const [[found], targets] = await Promise.all([
      tx
        .select({
          title: obligations.title,
          kind: obligations.kind,
          amountPaise: obligations.amountPaise,
          dueOn: obligations.dueOn,
          dueTime: obligations.dueTime,
          status: obligations.status,
        })
        .from(reminders)
        .innerJoin(obligations, eq(obligations.id, reminders.obligationId))
        .where(and(eq(reminders.id, reminderId), isNull(reminders.handledAt))),
      tx.select().from(pushSubscriptions),
    ]);
    return { reminder: found, devices: targets };
  });
  if (!reminder) return "skipped"; // already handled, or undone

  let isSent = false;
  if (reminder.status === "pending") {
    const { name, when } = describe(reminder);
    isSent =
      (await pushToDevices(db, userId, devices, channels.push, {
        title: name,
        body: `${reminder.kind === "renewal" ? "Expires" : "Due"} ${when}`,
        tag: reminderId,
        url: "/bills",
      })) ||
      (await sendByEmail(db, userId, channels.email, {
        idempotencyKey: reminderId,
        subject: `${name}: ${when}`,
        text: `${name}\nDue ${when}\n\nMark it done: ${siteUrl}/bills\n`,
      }));
  }

  await asUser(db, userId, (tx) =>
    tx
      .update(reminders)
      .set({ handledAt: now })
      .where(eq(reminders.id, reminderId)),
  );
  return isSent ? "sent" : "skipped";
}

/** Returns true if at least one device got it. */
export async function pushToDevices(
  db: Database,
  userId: string,
  devices: (PushTarget & { id: string })[],
  push: SendPush | null,
  notification: Notification,
): Promise<boolean> {
  if (!push || devices.length === 0) return false;

  const results = await Promise.allSettled(
    devices.map((device) => push(device, notification)),
  );
  const goneIds = devices
    .filter((_, index) => {
      const result = results[index];
      return result.status === "fulfilled" && result.value === "gone";
    })
    .map((device) => device.id);
  if (goneIds.length > 0) {
    await asUser(db, userId, (tx) =>
      tx
        .delete(pushSubscriptions)
        .where(inArray(pushSubscriptions.id, goneIds)),
    );
  }
  const isSent = results.some(
    (result) => result.status === "fulfilled" && result.value === "sent",
  );
  if (!isSent && results.some((result) => result.status === "rejected")) {
    throw new Error("Push failed"); // QStash will try again
  }
  return isSent;
}

async function sendByEmail(
  db: Database,
  userId: string,
  send: SendEmail | null,
  email: Omit<Email, "to">,
): Promise<boolean> {
  if (!send) return false;
  // Signed-in users can't read auth.users, so this lookup is system work.
  const [user] = await db
    .select({ email: authUsers.email })
    .from(authUsers)
    .where(eq(authUsers.id, userId));
  if (!user?.email) return false;

  await send({ to: user.email, ...email });
  return true;
}

function describe(due: {
  title: string;
  amountPaise: number | null;
  dueOn: string;
  dueTime: string | null;
}): { name: string; when: string } {
  return {
    name: [due.title, due.amountPaise && formatPaise(due.amountPaise)]
      .filter(Boolean)
      .join(", "),
    when: [formatDate(due.dueOn), due.dueTime && formatTime(due.dueTime)]
      .filter(Boolean)
      .join(" at "),
  };
}
