import { formatDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { movementLabel } from "@/core/movements";
import type { PersonLedger } from "@/server/services/ledger";
import { BalanceText } from "./balance-text";

/** A two-column khata page: money you gave, and money you got. */
export function LedgerCard({
  ledger,
  headingLevel: Heading = "h2",
}: {
  ledger: PersonLedger;
  headingLevel?: "h1" | "h2";
}) {
  const { name, balancePaise, expensesPaise, entries } = ledger;

  return (
    <section className="overflow-hidden rounded-lg border border-rule bg-sheet">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3">
        <Heading className="text-xl font-semibold">{name}</Heading>
        <p className="text-lg">
          <BalanceText balancePaise={balancePaise} />
        </p>
      </header>

      {entries.length === 0 ? (
        <p className="border-t border-rule px-4 py-3 text-muted">
          No entries yet.
        </p>
      ) : (
        <table className="w-full border-t border-rule text-left">
          <thead className="text-sm text-muted">
            <tr className="whitespace-nowrap">
              <th scope="col" className="px-4 py-2 font-normal">
                Entry
              </th>
              <th scope="col" className="px-3 py-2 text-right font-normal">
                You gave
              </th>
              <th
                scope="col"
                className="border-l-2 border-cloth/40 px-4 py-2 text-right font-normal"
              >
                You got
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-t border-rule align-top">
                <td className="px-4 py-2.5">
                  <p>
                    <span className="font-medium">
                      {movementLabel(entry.kind, entry.direction)}
                    </span>
                    {entry.purpose && <span> for {entry.purpose}</span>}
                  </p>
                  <p className="text-sm text-muted">
                    {formatDate(entry.occurredOn)} · “{entry.sourceText}”
                  </p>
                </td>
                <td className="amount px-3 py-2.5 text-right">
                  {entry.direction === "out" && formatPaise(entry.amountPaise)}
                </td>
                <td className="amount border-l-2 border-cloth/40 px-4 py-2.5 text-right">
                  {entry.direction === "in" && formatPaise(entry.amountPaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {expensesPaise > 0 && (
        <p className="border-t border-rule px-4 py-2.5 text-sm text-muted">
          Expenses of {formatPaise(expensesPaise)} are listed but not counted in
          the balance.
        </p>
      )}
    </section>
  );
}
