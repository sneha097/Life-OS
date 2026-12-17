import "server-only";
import { and, asc, desc, eq, gte, or } from "drizzle-orm";

import type { OpenBill } from "@/core/bills/match-bill";
import { dateInTimeZone } from "@/core/dates";
import { reminderTimes } from "@/core/reminders";
import type { ResolvedDue } from "@/core/resolution/resolve-due";
import { asUser, type Transaction } from "@/server/db/as-user";
import {
  inputs,
  obligations,
  reminders,
  transactions,
} from "@/server/db/schema";
import type { ServiceContext } from "./context";

export const dueColumns = {
  id: obligations.id,
  kind: obligations.kind,
  title: obligations.title,
  amountPaise: obligations.amountPaise,
  dueOn: obligations.dueOn,
  dueTime: obligations.dueTime,
  status: obligations.status,
  doneAt: obligations.doneAt,
};

export type Due = Pick<
  typeof obligations.$inferSelect,
  keyof typeof dueColumns
> & {
  /** Set when the bill came from an uploaded file. */
  fileInputId: string | null;
};

const RECENTLY_DONE_DAYS = 30;

/** Everything still due, soonest first, then what was finished recently. */
export async function listDues(tx: Transaction, now: Date): Promise<Due[]> {
  const recently = new Date(now.getTime() - RECENTLY_DONE_DAYS * 86_400_000);
  const rows = await tx
    .select({ ...dueColumns, inputId: inputs.id, filePath: inputs.filePath })
    .from(obligations)
    .innerJoin(inputs, eq(inputs.id, obligations.sourceInputId))
    .where(
      or(eq(obligations.status, "pending"), gte(obligations.doneAt, recently)),
    )
    .orderBy(
      asc(obligations.status),
      asc(obligations.dueOn),
      desc(obligations.doneAt),
    );
  return rows.map(({ inputId, filePath, ...due }) => ({
    ...due,
    fileInputId: filePath ? inputId : null,
  }));
}

export async function listOpenBills(tx: Transaction): Promise<OpenBill[]> {
  return tx
    .select({
      id: obligations.id,
      title: obligations.title,
      amountPaise: obligations.amountPaise,
      dueOn: obligations.dueOn,
    })
    .from(obligations)
    .where(and(eq(obligations.status, "pending"), eq(obligations.kind, "bill")))
    .orderBy(asc(obligations.dueOn));
}

/** Saves a bill or task with its reminders. */
export async function saveDue(
  tx: Transaction,
  context: ServiceContext,
  sourceInputId: string,
  due: ResolvedDue,
): Promise<void> {
  const { userId, now, timeZone } = context;
  const id = crypto.randomUUID();
  await tx.insert(obligations).values({ id, userId, sourceInputId, ...due });

  const times = reminderTimes(due, now, timeZone);
  if (times.length === 0) return;
  await tx
    .insert(reminders)
    .values(times.map((remindAt) => ({ userId, obligationId: id, remindAt })));
}

/** Marks a bill as settled. The payment itself points at the bill. */
export async function settleBill(
  tx: Transaction,
  billId: string,
  now: Date,
): Promise<void> {
  await tx
    .update(obligations)
    .set({ status: "done", doneAt: now })
    .where(eq(obligations.id, billId));
}

/** The "Paid" and "Done" buttons. A bill's payment is recorded as well. */
export async function markDone(
  context: ServiceContext,
  dueId: string,
): Promise<void> {
  const { db, userId, now, timeZone } = context;
  await asUser(db, userId, async (tx) => {
    const [due] = await tx
      .select()
      .from(obligations)
      .where(and(eq(obligations.id, dueId), eq(obligations.status, "pending")))
      .for("update"); // a double click must not pay twice
    if (!due) return;

    if (due.amountPaise !== null) {
      await tx.insert(transactions).values({
        userId,
        obligationId: due.id,
        sourceInputId: due.sourceInputId,
        kind: "expense",
        direction: "out",
        amountPaise: due.amountPaise,
        occurredOn: dateInTimeZone(now, timeZone),
        purpose: due.title,
      });
    }
    await settleBill(tx, dueId, now);
  });
}

/** Puts a paid bill back, and removes the payment that the button made. */
export async function reopen(
  context: ServiceContext,
  dueId: string,
): Promise<void> {
  await asUser(context.db, context.userId, async (tx) => {
    const [due] = await tx
      .update(obligations)
      .set({ status: "pending", doneAt: null })
      .where(and(eq(obligations.id, dueId), eq(obligations.status, "done")))
      .returning({ sourceInputId: obligations.sourceInputId });
    if (!due) return;

    await tx
      .delete(transactions)
      .where(
        and(
          eq(transactions.obligationId, dueId),
          eq(transactions.sourceInputId, due.sourceInputId),
        ),
      );
    // A payment the user typed has its own message, so only unlink it.
    await tx
      .update(transactions)
      .set({ obligationId: null })
      .where(eq(transactions.obligationId, dueId));
  });
}
