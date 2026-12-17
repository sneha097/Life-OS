import Link from "next/link";

import type { IsoDate } from "@/core/dates";
import type { Memory } from "@/core/memory/recall";
import { DueSummary } from "@/features/bills/due-summary";
import type { Due } from "@/server/services/dues";

/** What needs attention now. Nothing shows on a quiet day. */
export function Today({
  today,
  dues,
  notes,
}: {
  today: IsoDate;
  dues: Due[];
  notes: Memory[];
}) {
  if (dues.length + notes.length === 0) return null;

  return (
    <section className="mt-5 bg-brass px-5 py-4">
      <h2 className="display text-2xl">Today</h2>
      <ul className="mt-1 divide-y divide-ink/25">
        {dues.map((due) => (
          <li
            key={due.id}
            className="flex items-center justify-between gap-4 py-2 [&_p]:text-ink"
          >
            <DueSummary due={due} today={today} />
            <Link
              href="/bills"
              aria-label={`Open ${due.title} in bills`}
              className="py-2 font-semibold underline underline-offset-4"
            >
              Open
            </Link>
          </li>
        ))}
        {notes.map((note) => (
          <li key={note.id} className="py-2 text-lg break-words">
            {note.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
