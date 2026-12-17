/** A 24-hour clock time, such as "17:30". */
export type ClockTime = string;

export type TimeResolution =
  | { status: "resolved"; time: ClockTime }
  | { status: "ambiguous"; options: ClockTime[] }
  | { status: "invalid" };

const PART_OF_DAY = "subah|dopahar|shaam|sham|raat";

const TIME_PATTERN = new RegExp(
  String.raw`(?<![\p{L}\p{N}:])(?:` +
    [
      String.raw`(?:at\s+)?\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?`,
      String.raw`(?:${PART_OF_DAY})(?:\s+ko)?\s+\d{1,2}(?::\d{2})?(?:\s+baje)?`,
      String.raw`\d{1,2}(?::\d{2})?\s+baje`,
      String.raw`at\s+\d{1,2}(?::\d{2})?`,
      String.raw`\d{1,2}:\d{2}`,
    ].join("|") +
    String.raw`)(?![\p{L}\p{N}:])`,
  "iu",
);

export function findTimePhrase(text: string) {
  const match = TIME_PATTERN.exec(text);
  if (!match) return null;
  return {
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  };
}

/** "5pm" is exact. "at 5" could be morning or evening, so it is ambiguous. */
export function resolveTimePhrase(phrase: string): TimeResolution {
  const text = phrase.toLowerCase();
  const clock = /(\d{1,2})(?::(\d{2}))?/.exec(text);
  if (!clock) return { status: "invalid" };

  const hour = Number(clock[1]);
  const minute = Number(clock[2] ?? 0);
  if (hour > 23 || minute > 59) return { status: "invalid" };

  const half = /\d\s*([ap])\.?m/.exec(text)?.[1];
  const partOfDay = new RegExp(PART_OF_DAY).exec(text)?.[0];
  const isExact = hour > 12 || hour === 0 || /^0\d/.test(clock[1]);

  if (isExact) {
    return half || partOfDay
      ? { status: "invalid" } // "17pm"
      : { status: "resolved", time: format(hour, minute) };
  }
  const morning = format(hour % 12, minute);
  const evening = format((hour % 12) + 12, minute);

  if (half) {
    return { status: "resolved", time: half === "a" ? morning : evening };
  }
  if (partOfDay) {
    const isMorning =
      partOfDay === "subah" ||
      (partOfDay === "raat" && (hour < 5 || hour === 12));
    return { status: "resolved", time: isMorning ? morning : evening };
  }
  return { status: "ambiguous", options: [morning, evening] };
}

/** "17:30" becomes "5:30 pm". */
export function formatTime(time: ClockTime): string {
  const [hour, minute] = time.split(":").map(Number);
  const minutes = minute ? `:${String(minute).padStart(2, "0")}` : "";
  return `${hour % 12 || 12}${minutes} ${hour < 12 ? "am" : "pm"}`;
}

const format = (hour: number, minute: number): ClockTime =>
  `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
