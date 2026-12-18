import { addDays, instantInTimeZone, type IsoDate } from "@/core/dates";
import type { ClockTime } from "@/core/times";

const MORNING: ClockTime = "09:00";
const DAYS_BEFORE_A_BILL = 3;
/** Renewing a passport or licence takes weeks, so the first nudge is early. */
const DAYS_BEFORE_EXPIRY = [30, 7];

/**
 * When to remind someone. A time they chose is used exactly. Bills get one
 * reminder three days early and another on the day. Documents get a month,
 * a week, and the day. Past times are skipped.
 */
export function reminderTimes(
  due: {
    kind: "bill" | "task" | "renewal";
    dueOn: IsoDate;
    dueTime: ClockTime | null;
  },
  now: Date,
  timeZone: string,
): Date[] {
  const onTheDay = instantInTimeZone(
    due.dueOn,
    due.dueTime ?? MORNING,
    timeZone,
  );
  const early = (days: number) =>
    instantInTimeZone(addDays(due.dueOn, -days), MORNING, timeZone);
  if (due.kind === "renewal") {
    return [...DAYS_BEFORE_EXPIRY.map(early), onTheDay].filter(
      (time) => time > now,
    );
  }
  const times =
    due.kind === "bill"
      ? [
          instantInTimeZone(
            addDays(due.dueOn, -DAYS_BEFORE_A_BILL),
            MORNING,
            timeZone,
          ),
          onTheDay,
        ]
      : [onTheDay];
  return times.filter((time) => time > now);
}
