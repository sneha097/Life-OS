import { daysUntil, type IsoDate } from "@/core/dates";

/** "Today", "in 3 days" or "2 days late". */
export function describeWhen(dueOn: IsoDate, today: IsoDate): string {
  const days = daysUntil(dueOn, today);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "1 day late";
  return days > 0 ? `in ${days} days` : `${-days} days late`;
}

/** The parts of a date that a wall calendar prints. */
export function calendarParts(date: IsoDate) {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...options }).format(
      new Date(`${date}T00:00:00Z`),
    );
  return {
    day: part({ day: "numeric" }),
    month: part({ month: "long" }),
    weekday: part({ weekday: "long" }),
  };
}

const DONE_WORDS = { bill: "Paid", renewal: "Renewed", task: "Done" } as const;

/** "Paid" for a bill, "Renewed" for a passport, "Done" for anything else. */
export function doneWord(kind: keyof typeof DONE_WORDS): string {
  return DONE_WORDS[kind];
}

/** A passport isn't "due": it expires. */
export function dueWord(kind: keyof typeof DONE_WORDS): string {
  return kind === "renewal" ? "Expires" : "Due";
}
