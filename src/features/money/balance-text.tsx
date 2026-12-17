import { formatPaise } from "@/core/money";

/** Says the balance in words, so colour is never the only signal. */
export function BalanceText({ balancePaise }: { balancePaise: number }) {
  if (balancePaise === 0) return <span className="text-muted">Settled</span>;

  const theyOwe = balancePaise > 0;
  return (
    <span className={theyOwe ? "text-leaf" : "text-berry"}>
      {theyOwe ? "owes you " : "you owe "}
      <span className="amount">{formatPaise(Math.abs(balancePaise))}</span>
    </span>
  );
}
