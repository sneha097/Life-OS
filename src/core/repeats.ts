import type { IsoDate } from "@/core/dates";

export type Repeat = "monthly" | "yearly";

const PATTERNS: { repeats: Repeat; isClear: boolean; pattern: RegExp }[] = [
  {
    repeats: "monthly",
    isClear: true,
    pattern:
      /(?<!\p{L})(?:(?:every|each) month|har (?:mahine|month))(?: (?:ki|ko))?(?!\p{L})/iu,
  },
  {
    repeats: "yearly",
    isClear: true,
    pattern:
      /(?<!\p{L})(?:(?:every|each) year|har saal)(?: (?:ki|ko))?(?!\p{L})/iu,
  },
  // "Monthly rent" repeats, but "monthly groceries" may just be a name.
  {
    repeats: "monthly",
    isClear: false,
    pattern: /(?<!\p{L})monthly(?!\p{L})/iu,
  },
  {
    repeats: "yearly",
    isClear: false,
    pattern: /(?<!\p{L})(?:yearly|annually)(?!\p{L})/iu,
  },
];

export function findRepeat(text: string) {
  for (const { repeats, isClear, pattern } of PATTERNS) {
    const match = pattern.exec(text);
    if (match) return { repeats, isClear, text: match[0] };
  }
  return null;
}

/**
 * `day` is the day it was first due. Without it, a bill for the 31st would
 * become the 28th in February and stay there.
 */
export function nextDueDate(
  dueOn: IsoDate,
  repeats: Repeat,
  day: number,
): IsoDate {
  const [year, month] = dueOn.split("-").map(Number);
  const nextYear = repeats === "yearly" || month === 12 ? year + 1 : year;
  const nextMonth = repeats === "yearly" ? month : (month % 12) + 1;

  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${nextYear}-${pad(nextMonth)}-${pad(Math.min(day, lastDay))}`;
}

export function describeRepeat(repeats: Repeat): string {
  return repeats === "monthly" ? "every month" : "every year";
}
