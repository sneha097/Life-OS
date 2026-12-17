import { formatDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { movementLabel } from "@/core/movements";
import type { PersonLedger } from "@/server/services/ledger";
import { BalanceText } from "./balance-text";

/** A khata page with two columns: money you gave, and money you got. */
export function LedgerCard({
  ledger,
  headingLevel: Heading = "h2",
}: {
  ledger: PersonLedger;
  headingLevel?: "h1" | "h2";
}) {
  const { name, balancePaise, expensesPaise, entries } = ledger;

  return (
    <section>
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 pb-3">
        <Heading className="font-sign text-3xl">{name}</Heading>
        <p className="text-xl">
          <BalanceText balancePaise={balancePaise} />
        </p>
      </header>

      {entries.length === 0 ? (
        <p className="text-muted">No entries yet.</p>
      ) : (
        <table className="w-full text-left">
          <thead>
            <tr className="border-b-2 border-ink whitespace-nowrap">
              <th scope="col" className="py-1.5 font-semibold">
                Entry
              </th>
              <th scope="col" className="px-3 py-1.5 text-right font-semibold">
                You gave
              </th>
              <th
                scope="col"
                className="border-l-2 border-rani py-1.5 pl-3 text-right font-semibold"
              >
                You got
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-b border-rule align-top">
                <td className="py-2.5 pr-2">
                  <p className="font-semibold">
                    {movementLabel(entry.kind, entry.direction)}
                    {entry.purpose && ` for ${entry.purpose}`}
                  </p>
                  <p className="text-muted">{formatDate(entry.occurredOn)}</p>
                  <p className="font-hand text-muted">{entry.sourceText}</p>
                </td>
                <td className="amount px-3 py-2.5 text-right">
                  {entry.direction === "out" && formatPaise(entry.amountPaise)}
                </td>
                <td className="amount border-l-2 border-rani py-2.5 pl-3 text-right">
                  {entry.direction === "in" && formatPaise(entry.amountPaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {expensesPaise > 0 && (
        <p className="pt-3 text-muted">
          {formatPaise(expensesPaise)} of this was spending, so it isn&apos;t
          part of what anyone owes.
        </p>
      )}
    </section>
  );
}
