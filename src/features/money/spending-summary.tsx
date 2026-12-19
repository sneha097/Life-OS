import Link from "next/link";

import { formatPaise } from "@/core/money";
import {
  categoryName,
  monthName,
  shiftMonth,
  type SpendingSummary as Summary,
} from "@/core/spending";

/**
 * A month of spending by category, with how it compares to the month
 * before. The arrows move between months; the future has nothing to show.
 */
export function SpendingSummary({
  month,
  thisMonth,
  summary,
  previousTotalPaise,
}: {
  month: string;
  thisMonth: string;
  summary: Summary;
  previousTotalPaise: number;
}) {
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const change = summary.totalPaise - previousTotalPaise;

  return (
    <section aria-labelledby="spending">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="spending" className="display text-2xl">
          {month === thisMonth
            ? "Spent this month"
            : `Spent in ${monthName(month)}`}
        </h2>
        <p className="amount display text-2xl">
          {formatPaise(summary.totalPaise)}
        </p>
      </div>

      <div className="slip px-5 py-4">
        <nav
          aria-label="Months"
          className="mb-4 flex items-center justify-between gap-3"
        >
          <Link
            href={`/money?month=${previous}`}
            className="rounded-md px-2 py-1 font-semibold hover:bg-ink/10"
          >
            ‹ {monthName(previous).split(" ")[0]}
          </Link>
          <span className="font-semibold">{monthName(month)}</span>
          {next <= thisMonth ? (
            <Link
              href={`/money?month=${next}`}
              className="rounded-md px-2 py-1 font-semibold hover:bg-ink/10"
            >
              {monthName(next).split(" ")[0]} ›
            </Link>
          ) : (
            <span className="w-16" />
          )}
        </nav>

        {summary.categories.length === 0 ? (
          <p>
            Nothing spent{month === thisMonth ? " yet" : ""}. Try “Spent 450 on
            groceries”.
          </p>
        ) : (
          <>
            <ul className="space-y-3">
              {summary.categories.map(
                ({ category, totalPaise, share, count }) => (
                  <li key={category}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">
                        {categoryName(category)}
                        <span className="ml-2 text-sm font-normal text-muted">
                          {count} {count === 1 ? "time" : "times"}
                        </span>
                      </span>
                      <span className="amount">{formatPaise(totalPaise)}</span>
                    </div>
                    <div
                      className="mt-1 h-2.5 overflow-hidden rounded-full bg-ink/10"
                      role="img"
                      aria-label={`${share}% of the month`}
                    >
                      <div
                        className="h-full rounded-full bg-steel"
                        style={{ width: `${Math.max(share, 2)}%` }}
                      />
                    </div>
                  </li>
                ),
              )}
            </ul>

            <div className="mt-5 space-y-1 border-t-2 border-dashed border-rule pt-3 text-muted">
              {previousTotalPaise > 0 && (
                <p>
                  {change === 0
                    ? `The same as ${monthName(previous).split(" ")[0]}.`
                    : `${formatPaise(Math.abs(change))} ${change > 0 ? "more" : "less"} than ${monthName(previous).split(" ")[0]}.`}
                </p>
              )}
              {summary.biggest && (
                <p>
                  Biggest: {summary.biggest.label},{" "}
                  {formatPaise(summary.biggest.amountPaise)}.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
