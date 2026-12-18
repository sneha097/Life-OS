import { formatPaise } from "@/core/money";

export interface MorningItem {
  title: string;
  amountPaise: number | null;
  isLate: boolean;
}

const SHOWN = 3;

/**
 * One line for the morning notification: "Electricity bill ₹1,850 (late),
 * Priya's birthday and 2 more". Null on a quiet day, so nothing is sent.
 */
export function describeMorning(
  dues: MorningItem[],
  notes: string[],
): { title: string; body: string } | null {
  const parts = [
    ...dues.map(({ title, amountPaise, isLate }) =>
      [title, amountPaise && formatPaise(amountPaise), isLate && "(late)"]
        .filter(Boolean)
        .join(" "),
    ),
    ...notes.map((note) => (note.length > 60 ? `${note.slice(0, 57)}…` : note)),
  ];
  if (parts.length === 0) return null;

  const more = parts.length - SHOWN;
  const shown = parts.slice(0, SHOWN).join(", ");
  return {
    title: parts.length === 1 ? "Today" : `Today: ${parts.length} things`,
    body: more > 0 ? `${shown} and ${more} more` : shown,
  };
}
