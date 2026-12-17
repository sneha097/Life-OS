import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { BalanceList } from "@/features/people/balance-list";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { listBalances } from "@/server/services/ledger";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const { db, userId } = await getServiceContext();
  const balances = await asUser(db, userId, listBalances);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="mb-4 font-sign text-4xl">People</h1>
      <Slip>
        {balances.length > 0 ? (
          <BalanceList balances={balances} />
        ) : (
          <p>
            No one here yet. Write “Lent Rahul 2000” in the inbox and his khata
            will open.
          </p>
        )}
      </Slip>
    </main>
  );
}
