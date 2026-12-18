import { formatDate, type IsoDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { describeRepeat } from "@/core/repeats";
import { formatTime } from "@/core/times";
import type { Due } from "@/server/services/dues";
import { describeWhen, doneWord, dueWord } from "./describe-due";

export function DueSummary({
  due,
  today,
}: {
  due: Omit<Due, "fileInputId">;
  today: IsoDate;
}) {
  return (
    <div className="min-w-0">
      <p className="text-lg break-words">
        {due.title}{" "}
        {due.amountPaise !== null && (
          <span className="amount">{formatPaise(due.amountPaise)}</span>
        )}
      </p>
      {due.status === "done" ? (
        <p className="font-semibold text-leaf">{doneWord(due.kind)}</p>
      ) : (
        <p className="text-muted">
          {dueWord(due.kind)} {formatDate(due.dueOn)}
          {due.dueTime && ` at ${formatTime(due.dueTime)}`} (
          {describeWhen(due.dueOn, today).toLowerCase()})
          {due.repeats && `, ${describeRepeat(due.repeats)}`}
        </p>
      )}
    </div>
  );
}
