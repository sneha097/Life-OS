import Link from "next/link";

import type { PersonBalance } from "@/server/services/ledger";
import { BalanceText } from "./balance-text";

export function BalanceList({ balances }: { balances: PersonBalance[] }) {
  return (
    <ul className="divide-y divide-rule">
      {balances.map(({ personId, name, balancePaise }) => (
        <li key={personId}>
          <Link
            href={`/people/${personId}`}
            className="flex flex-wrap items-baseline justify-between gap-x-4 py-3 underline-offset-4 hover:underline"
          >
            <span className="text-lg font-semibold">{name}</span>
            <BalanceText balancePaise={balancePaise} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
