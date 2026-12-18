import {
  dateInTimeZone,
  formatDate,
  type IsoDate,
  resolveDuePhrase,
} from "@/core/dates";
import type { Draft } from "@/core/extraction/schema";
import { parseAmount } from "@/core/money";
import type { Repeat } from "@/core/repeats";
import { type ClockTime, formatTime, resolveTimePhrase } from "@/core/times";
import type { Question } from "./question";
import type { Asked, ResolveContext } from "./resolve";

export interface ResolvedDue {
  kind: "bill" | "task" | "renewal";
  title: string;
  /** Null for tasks, and for bills whose amount isn't known yet. */
  amountPaise: number | null;
  dueOn: IsoDate;
  dueTime: ClockTime | null;
  repeats: Repeat | null;
}

export type DueResolution = { status: "ready"; due: ResolvedDue } | Asked;

/** Turns a draft into a bill or reminder, or into the next question to ask. */
export function resolveDue(
  draft: Draft,
  context: Pick<ResolveContext, "receivedAt" | "timeZone">,
): DueResolution {
  const kind = draft.dueKind ?? (draft.amountText ? "bill" : "task");

  if (!draft.purpose) {
    return ask("title", "What is it for?", "text");
  }
  const amountPaise = draft.amountText ? parseAmount(draft.amountText) : null;
  if (kind === "bill" && amountPaise === null && !draft.amountUnknown) {
    return ask("amount", `How much is “${draft.purpose}”?`, "text", [
      { value: "unknown", label: "I don't know yet" },
    ]);
  }

  const dueOn = resolveDueDate(draft, context);
  if (typeof dueOn !== "string") return dueOn;

  const dueTime = resolveDueTime(draft);
  if (dueTime && typeof dueTime !== "string") return dueTime;

  return {
    status: "ready",
    due: {
      kind,
      title: draft.purpose,
      amountPaise,
      dueOn,
      dueTime,
      repeats: draft.repeats ?? null,
    },
  };
}

function resolveDueDate(
  draft: Draft,
  context: Pick<ResolveContext, "receivedAt" | "timeZone">,
): IsoDate | Asked {
  if (draft.dueOn) return draft.dueOn;
  if (!draft.dateText) return ask("due_date", "When is it due?", "date");

  const today = dateInTimeZone(context.receivedAt, context.timeZone);
  const result = resolveDuePhrase(draft.dateText, today);
  if (result.status === "resolved") return result.date;
  return ask(
    "due_date",
    `Which day did you mean by “${draft.dateText}”?`,
    "date",
    result.status === "ambiguous"
      ? result.options.map((date) => ({ value: date, label: formatDate(date) }))
      : [],
  );
}

function resolveDueTime(draft: Draft): ClockTime | null | Asked {
  if (draft.dueTime) return draft.dueTime;
  if (!draft.timeText) return null;

  const result = resolveTimePhrase(draft.timeText);
  if (result.status === "resolved") return result.time;
  return ask(
    "time",
    "What time should I remind you?",
    "time",
    result.status === "ambiguous"
      ? result.options.map((time) => ({ value: time, label: formatTime(time) }))
      : [],
  );
}

function ask(
  field: Question["field"],
  prompt: string,
  input: Question["input"],
  options: Question["options"] = [],
): Asked {
  return { status: "ask", question: { field, prompt, options, input } };
}
