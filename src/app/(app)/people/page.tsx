import type { Metadata } from "next";

import { BalanceList } from "@/features/people/balance-list";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { listBalances } from "@/server/services/ledger";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const { db, userId } = await getServiceContext();
  const balances = await asUser(db, userId, listBalances);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="mb-5 text-2xl font-semibold">People</h1>
      {balances.length > 0 ? (
        <BalanceList balances={balances} />
      ) : (
        <p className="text-muted">
          No one here yet. Write “Lent Rahul 2000” in the inbox and his ledger
          will appear.
        </p>
      )}
    </main>
  );
}
