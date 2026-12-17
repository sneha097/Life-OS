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
  const { kind, direction, amountPaise, personName, purpose, occurredOn } =
    transaction;
  const details = [personName, purpose, formatDate(occurredOn)].filter(Boolean);

  return (
    <div className="flex w-fit max-w-full items-center gap-5 rounded-lg border border-rule bg-sheet py-2 pr-3 pl-4">
      <div>
        <p>
          {movementLabel(kind, direction)}{" "}
          <span className="amount text-lg">{formatPaise(amountPaise)}</span>
        </p>
        <p className="text-sm text-muted">{details.join(" · ")}</p>
      </div>
      <UndoButton inputId={inputId} />
    </div>
  );
}
