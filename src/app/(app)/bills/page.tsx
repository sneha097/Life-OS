import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { dateInTimeZone, daysUntil } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { CalendarLeaf } from "@/features/bills/calendar-leaf";
import { FinishedList } from "@/features/bills/finished-list";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { listDues } from "@/server/services/dues";

export const metadata: Metadata = { title: "Bills" };

export default async function BillsPage() {
  const { db, userId, now, timeZone } = await getServiceContext();
  const dues = await asUser(db, userId, (tx) => listDues(tx, now));
  const today = dateInTimeZone(now, timeZone);

  const pending = dues.filter((due) => due.status === "pending");
  const finished = dues.filter((due) => due.status === "done");
  const thisWeek = pending
    .filter((due) => daysUntil(due.dueOn, today) <= 7)
    .reduce((total, due) => total + (due.amountPaise ?? 0), 0);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6">
        <h1 className="font-sign text-4xl">Bills and reminders</h1>
        {thisWeek > 0 && (
          <p className="text-lg">
            <span className="amount">{formatPaise(thisWeek)}</span> to pay by
            next week
          </p>
        )}
      </div>

      {pending.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-5">
          {pending.map((due) => (
            <CalendarLeaf key={due.id} due={due} today={today} />
          ))}
        </div>
      ) : (
        <Slip>
          <p className="max-w-prose">
            Nothing is due. Write “Rent 12000 due on 1st” in the inbox, or add a
            photo of a bill there.
          </p>
        </Slip>
      )}

      {finished.length > 0 && (
        <section className="mt-10 max-w-xl">
          <h2 className="mb-2 font-sign text-2xl">
            Finished in the last 30 days
          </h2>
          <Slip>
            <FinishedList dues={finished} />
          </Slip>
        </section>
      )}
    </main>
  );
}
