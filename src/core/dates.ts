/** A calendar date with no time, such as "2026-12-16". */
export type IsoDate = string;

export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

const DAY_MS = 86_400_000;
/** A date with no year that lands further back than this is worth checking. */
const MAX_DAYS_BACK_WITHOUT_YEAR = 180;

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

const DAY = String.raw`\d{1,2}(?:st|nd|rd|th)?`;
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;

const DATE_PATTERN = new RegExp(
  String.raw`(?<![\p{L}\p{N}/-])(?:on\s+)?(?:the\s+)?(?:` +
    [
      String.raw`\d{4}-\d{2}-\d{2}`,
      String.raw`\d{1,2}[/-]\d{1,2}(?:[/-]\d{4})?`,
      `${DAY}\\s+(?:of\\s+)?${MONTH}(?:,?\\s+\\d{4})?`,
      `${MONTH}\\s+${DAY}(?:,?\\s+\\d{4})?`,
      String.raw`\d{1,2}(?:st|nd|rd|th)`,
      String.raw`day before yesterday|yesterday|today|aaj|kal|parson?`,
      String.raw`\d{1,3}\s+(?:days?\s+ago|din\s+pehle)`,
      `(?:last\\s+)?(?:${WEEKDAYS.join("|")})`,
    ].join("|") +
    String.raw`)(?![\p{L}\p{N}/]|-\d)`,
  "iu",
);

export interface DateMatch {
  text: string;
  start: number;
  end: number;
}

export type DateResolution =
  | { status: "resolved"; date: IsoDate }
  | { status: "ambiguous"; options: IsoDate[] }
  | { status: "invalid" };

export function findDatePhrase(text: string): DateMatch | null {
  const match = DATE_PATTERN.exec(text);
  if (!match) return null;
  return {
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  };
}

/** The user's calendar date at a moment in time. */
export function dateInTimeZone(instant: Date, timeZone: string): IsoDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const part = (type: string) =>
    parts.find((candidate) => candidate.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return toIso(new Date(toUtc(date).getTime() + days * DAY_MS));
}

/**
 * Turns a phrase into a date relative to the day the message was sent.
 * Phase 1 records things that already happened, so "kal" means yesterday.
 * Future dates are never accepted.
 */
export function resolveDatePhrase(
  phrase: string,
  today: IsoDate,
): DateResolution {
  const text = phrase
    .toLowerCase()
    .replace(/^(?:on\s+)?(?:the\s+)?/, "")
    .trim();

  if (/^(today|aaj)$/.test(text)) return resolved(today);
  if (/^(yesterday|kal)$/.test(text)) return resolved(addDays(today, -1));
  if (/^(day before yesterday|parson?)$/.test(text)) {
    return resolved(addDays(today, -2));
  }

  const daysAgo = /^(\d{1,3})\s+(?:days?\s+ago|din\s+pehle)$/.exec(text);
  if (daysAgo) return resolved(addDays(today, -Number(daysAgo[1])));

  const weekday = /^(last\s+)?([a-z]+day)$/.exec(text);
  if (weekday && WEEKDAYS.includes(weekday[2])) {
    return resolveWeekday(weekday[2], Boolean(weekday[1]), today);
  }

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) return exactDate(+iso[1], +iso[2], +iso[3], today);

  // Indian order: day, then month.
  const numeric = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?$/.exec(text);
  if (numeric) {
    return dayAndMonth(+numeric[1], +numeric[2], numeric[3], today);
  }

  const dayFirst =
    /^(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)(?:,?\s+(\d{4}))?$/.exec(
      text,
    );
  if (dayFirst) {
    const month = MONTHS.indexOf(dayFirst[2].slice(0, 3)) + 1;
    return dayAndMonth(+dayFirst[1], month, dayFirst[3], today);
  }

  const monthFirst =
    /^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/.exec(text);
  if (monthFirst) {
    const month = MONTHS.indexOf(monthFirst[1].slice(0, 3)) + 1;
    return dayAndMonth(+monthFirst[2], month, monthFirst[3], today);
  }

  const dayOnly = /^(\d{1,2})(?:st|nd|rd|th)$/.exec(text);
  if (dayOnly) return latestDayOfMonth(+dayOnly[1], today);

  return { status: "invalid" };
}

export function formatDate(date: IsoDate): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(toUtc(date));
}

function resolveWeekday(
  name: string,
  saidLast: boolean,
  today: IsoDate,
): DateResolution {
  const daysBack = (toUtc(today).getUTCDay() - WEEKDAYS.indexOf(name) + 7) % 7;
  if (daysBack > 0) return resolved(addDays(today, -daysBack));

  // "Friday" said on a Friday could mean today or a week ago.
  const lastWeek = addDays(today, -7);
  return saidLast
    ? resolved(lastWeek)
    : { status: "ambiguous", options: [today, lastWeek] };
}

function dayAndMonth(
  day: number,
  month: number,
  year: string | undefined,
  today: IsoDate,
): DateResolution {
  if (year) return exactDate(Number(year), month, day, today);

  const thisYear = Number(today.slice(0, 4));
  const candidate =
    [thisYear, thisYear - 1]
      .map((candidateYear) => buildDate(candidateYear, month, day))
      .find((date) => date !== null && date <= today) ?? null;

  if (!candidate) return { status: "invalid" };
  return candidate < addDays(today, -MAX_DAYS_BACK_WITHOUT_YEAR)
    ? { status: "ambiguous", options: [candidate] }
    : resolved(candidate);
}

function latestDayOfMonth(day: number, today: IsoDate): DateResolution {
  let year = Number(today.slice(0, 4));
  let month = Number(today.slice(5, 7));
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidate = buildDate(year, month, day);
    if (candidate && candidate <= today) return resolved(candidate);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return { status: "invalid" };
}

function exactDate(
  year: number,
  month: number,
  day: number,
  today: IsoDate,
): DateResolution {
  const date = buildDate(year, month, day);
  return date && date <= today ? resolved(date) : { status: "invalid" };
}

/** Returns null for dates that don't exist, such as 31 February. */
function buildDate(year: number, month: number, day: number): IsoDate | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const exists = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? toIso(date) : null;
}

const resolved = (date: IsoDate): DateResolution => ({
  status: "resolved",
  date,
});
const toUtc = (date: IsoDate) => new Date(`${date}T00:00:00Z`);
const toIso = (date: Date): IsoDate => date.toISOString().slice(0, 10);
