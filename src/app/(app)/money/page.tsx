import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { dateInTimeZone, formatDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { BalanceList } from "@/features/money/balance-list";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { getSpending, listBalances } from "@/server/services/ledger";

export const metadata: Metadata = { title: "Money" };

export default async function MoneyPage() {
  const { db, userId, now, timeZone } = await getServiceContext();
  const monthStart = `${dateInTimeZone(now, timeZone).slice(0, 7)}-01`;
  const [balances, spending] = await asUser(db, userId, (tx) =>
    Promise.all([listBalances(tx), getSpending(tx, monthStart)]),
  );

  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 px-4 py-6">
      <h1 className="display text-4xl">Money</h1>

      <section>
        <h2 className="mb-2 display text-2xl">Who owes whom</h2>
        <Slip>
          {balances.length > 0 ? (
            <BalanceList balances={balances} />
          ) : (
            <p>Write “Lent Rahul 2000” and his page will open here.</p>
          )}
        </Slip>
      </section>

      <section>
        <h2 className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 display text-2xl">
          Spent this month{" "}
          <span className="amount">{formatPaise(spending.totalPaise)}</span>
        </h2>
        <Slip>
          {spending.entries.length > 0 ? (
            <ul className="divide-y divide-rule">
              {spending.entries.map((entry) => (
                <li key={entry.id} className="flex gap-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">
                      {entry.purpose ?? entry.personName ?? entry.sourceText}
                    </p>
                    <p className="text-muted">
                      {formatDate(entry.occurredOn)}
                      {entry.personName &&
                        entry.purpose &&
                        `, with ${entry.personName}`}
                    </p>
                  </div>
                  <span className="amount">
                    {formatPaise(entry.amountPaise)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing yet. Try “Spent 450 on groceries”.</p>
          )}
        </Slip>
      </section>
    </main>
  );
}
