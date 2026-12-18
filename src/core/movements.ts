/**
 * The ways money can move, from the user's point of view. The two "owe"
 * movements are money that hasn't moved yet: "Rahul se 500 lene hain".
 * Like a loan, "out" raises what they owe and "in" lowers it.
 */
export const MOVEMENTS = {
  expense: { kind: "expense", direction: "out", label: "Expense" },
  income: { kind: "income", direction: "in", label: "Income" },
  lend: { kind: "lend", direction: "out", label: "Lent" },
  borrow: { kind: "borrow", direction: "in", label: "Borrowed" },
  repay_received: { kind: "repay", direction: "in", label: "Paid you back" },
  repay_paid: { kind: "repay", direction: "out", label: "You paid back" },
  owed_to_me: { kind: "owe", direction: "out", label: "Owes you" },
  i_owe: { kind: "owe", direction: "in", label: "You owe" },
} as const;

export type Movement = keyof typeof MOVEMENTS;
export type TransactionKind = (typeof MOVEMENTS)[Movement]["kind"];
export type Direction = (typeof MOVEMENTS)[Movement]["direction"];

export const MOVEMENT_NAMES = Object.keys(MOVEMENTS) as [
  Movement,
  ...Movement[],
];

/** Loans and repayments need a person; expenses and income don't. */
export function needsPerson(movement: Movement): boolean {
  return movement !== "expense" && movement !== "income";
}

export function movementLabel(
  kind: TransactionKind,
  direction: Direction,
): string {
  const movement = Object.values(MOVEMENTS).find(
    (candidate) => candidate.kind === kind && candidate.direction === direction,
  );
  return movement?.label ?? kind;
}
