import { dateInTimeZone, DEFAULT_TIME_ZONE, formatDate } from "@/core/dates";
import { extractWithRules } from "@/core/extraction/rules";
import { formatPaise, parseAmount } from "@/core/money";
import { splitEvenly } from "@/core/split";
import type { Extraction } from "@/core/extraction/schema";
import { movementLabel, MOVEMENTS } from "@/core/movements";
import { describeRepeat } from "@/core/repeats";
import { toDisplayName } from "@/core/resolution/match-person";
import { resolveTransaction } from "@/core/resolution/resolve";
import { resolveDue } from "@/core/resolution/resolve-due";
import { formatTime } from "@/core/times";

export interface Preview {
  /** What will be saved, such as "Lent ₹2,000". */
  headline: string;
  /** Who, what for and when. */
  details: string[];
}

/**
 * Shows how a message will be read while it is still being typed. It runs the
 * same rules as the server, in the browser, so it needs no network call. It
 * doesn't know the user's people or bills, so the server has the final word.
 */
export function previewMessage(message: string, now: Date): Preview | null {
  const extraction = extractWithRules(message);
  if (!extraction) return null;
  if (extraction.intent === "split_bill") return previewSplit(extraction);

  const draft = {
    ...extraction,
    source: "rules" as const,
    personChoice: null,
    occurredOn: null,
  };
  const context = {
    people: [],
    openBills: [],
    receivedAt: now,
    timeZone: DEFAULT_TIME_ZONE,
  };
  const day = (date: string) =>
    date === dateInTimeZone(now, DEFAULT_TIME_ZONE)
      ? "today"
      : formatDate(date);

  if (draft.intent === "log_transaction") {
    if (draft.movement === "expense" && draft.purpose && !draft.amountText) {
      // The amount may be on a saved bill, which only the server can see.
      return { headline: `Paid ${draft.purpose}`, details: ["checking bills"] };
    }
    const result = resolveTransaction(draft, context);
    if (result.status === "ask") return asks(result.question.prompt);
    const { movement, amountPaise, occurredOn, purpose } = result.transaction;
    const { kind, direction } = MOVEMENTS[movement];
    const name = draft.personName ? toDisplayName(draft.personName) : null;
    if (kind === "owe" && name) {
      const amount = formatPaise(amountPaise);
      return {
        headline:
          direction === "out"
            ? `${name} owes you ${amount}`
            : `You owe ${name} ${amount}`,
        details: [purpose ?? "in Money"].filter((detail) => detail !== null),
      };
    }
    return {
      headline: `${movementLabel(kind, direction)} ${formatPaise(amountPaise)}`,
      details: [
        draft.personName ? toDisplayName(draft.personName) : null,
        purpose,
        day(occurredOn),
      ].filter((detail) => detail !== null),
    };
  }

  if (draft.intent === "add_due") {
    const result = resolveDue(draft, context);
    if (result.status === "ask") return asks(result.question.prompt);
    const { title, amountPaise, dueOn, dueTime, repeats } = result.due;
    return {
      headline: [title, amountPaise && formatPaise(amountPaise)]
        .filter(Boolean)
        .join(" "),
      details: [
        `due ${day(dueOn)}`,
        ...(dueTime ? [`at ${formatTime(dueTime)}`] : []),
        ...(repeats ? [describeRepeat(repeats)] : []),
      ],
    };
  }
  return null;
}

const asks = (prompt: string): Preview => ({
  headline: "I'll ask",
  details: [prompt],
});

/** "Split 3 ways: Rahul and Priya owe you ₹800 each". */
function previewSplit({ amountText, splitWith }: Extraction): Preview | null {
  const totalPaise = amountText ? parseAmount(amountText) : null;
  const names = (splitWith ?? []).map(toDisplayName);
  if (!totalPaise || names.length === 0) return null;
  const { yoursPaise, eachPaise } = splitEvenly(totalPaise, names.length);
  const who =
    names.length === 1
      ? `${names[0]} owes`
      : `${names.slice(0, -1).join(", ")} and ${names.at(-1)} owe`;
  return {
    headline: `Split ${names.length + 1} ways`,
    details: [
      `${who} you ${formatPaise(eachPaise)}${names.length > 1 ? " each" : ""}`,
      `your share ${formatPaise(yoursPaise)}`,
    ],
  };
}
