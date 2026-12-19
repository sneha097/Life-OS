import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { dateInTimeZone } from "@/core/dates";
import { shiftMonth, summarizeSpending } from "@/core/spending";
import { BalanceList } from "@/features/money/balance-list";
import { SpendingSummary } from "@/features/money/spending-summary";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { listBalances, listMonthExpenses } from "@/server/services/ledger";

export const metadata: Metadata = { title: "Money" };

export default async function MoneyPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { db, userId, now, timeZone } = await getServiceContext();
  const thisMonth = dateInTimeZone(now, timeZone).slice(0, 7);
  const asked = (await searchParams).month;
  const month =
    asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) && asked <= thisMonth
      ? asked
      : thisMonth;

  const [balances, expenses, previous] = await asUser(db, userId, (tx) =>
    Promise.all([
      listBalances(tx),
      listMonthExpenses(tx, month),
      listMonthExpenses(tx, shiftMonth(month, -1)),
    ]),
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

      <SpendingSummary
        month={month}
        thisMonth={thisMonth}
        summary={summarizeSpending(expenses)}
        previousTotalPaise={summarizeSpending(previous).totalPaise}
      />
    </main>
  );
}
