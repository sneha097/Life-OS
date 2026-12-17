import { formatDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { movementLabel } from "@/core/movements";
import type { SavedTransaction } from "@/server/services/feed";
import { UndoButton } from "./undo-button";

export function SavedCard({
  inputId,
  transaction,
}: {
  inputId: string;
  transaction: SavedTransaction;
}) {
  const { kind, direction, amountPaise, paidBillTitle } = transaction;

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-lg">
          {paidBillTitle ? "Paid" : movementLabel(kind, direction)}{" "}
          <span className="amount">{formatPaise(amountPaise)}</span>
        </p>
        <p className="break-words text-muted">{describe(transaction)}</p>
        {paidBillTitle && (
          <p className="font-semibold text-leaf">{paidBillTitle} is settled</p>
        )}
      </div>
      <UndoButton inputId={inputId} />
    </div>
  );
}

/** "with Rahul, for dinner, 15 Dec 2026" */
function describe(transaction: SavedTransaction): string {
  const { personName, purpose, occurredOn, paidBillTitle } = transaction;
  return [
    personName && `with ${personName}`,
    purpose && !paidBillTitle && `for ${purpose}`,
    formatDate(occurredOn),
  ]
    .filter(Boolean)
    .join(", ");
}
