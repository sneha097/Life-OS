import type { IsoDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { describeWhen } from "@/features/bills/describe-due";

/** The lines that peek out of the drawers. */
export function describeBills(
  dues: { title: string; dueOn: IsoDate }[],
  today: IsoDate,
): string | null {
  const [next] = dues;
  return next
    ? `${next.title}, ${describeWhen(next.dueOn, today).toLowerCase()}`
    : null;
}

export function describeMoney(
  balances: { name: string; balancePaise: number }[],
  spentPaise: number,
): string | null {
  const [largest] = balances;
  if (largest) {
    const amount = formatPaise(Math.abs(largest.balancePaise));
    return largest.balancePaise > 0
      ? `${largest.name} owes you ${amount}`
      : `You owe ${largest.name} ${amount}`;
  }
  return spentPaise > 0 ? `${formatPaise(spentPaise)} spent this month` : null;
}
