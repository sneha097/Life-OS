import type { Metadata } from "next";
import Link from "next/link";

import { dateInTimeZone } from "@/core/dates";
import { CalendarLeaf } from "@/features/bills/calendar-leaf";
import { describeWhen } from "@/features/bills/describe-due";
import { Composer } from "@/features/inbox/composer";
import { Feed } from "@/features/inbox/feed";
import { getServiceContext } from "@/server/services/context";
import { getHome } from "@/server/services/feed";

export const metadata: Metadata = { title: "Inbox" };

/** Reading a photo of a bill can take a while. */
export const maxDuration = 60;

export default async function InboxPage() {
  const context = await getServiceContext();
  const { items, dues } = await getHome(context);
  const today = dateInTimeZone(context.now, context.timeZone);
  const next = dues.find((due) => due.status === "pending");

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 gap-10 px-4">
      <main className="mx-auto flex w-full max-w-2xl min-w-0 flex-col">
        <h1 className="sr-only">Life Inbox</h1>
        {next && (
          <p className="pt-3 lg:hidden">
            Next:{" "}
            <Link
              href="/bills"
              className="font-semibold underline underline-offset-4"
            >
              {next.title}, {describeWhen(next.dueOn, today).toLowerCase()}
            </Link>
          </p>
        )}
        <Feed items={items} today={today} />
        <Composer showExamples={items.length === 0} />
      </main>

      {next && (
        <aside aria-label="Next due" className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-28 pt-2">
            <CalendarLeaf key={next.id} due={next} today={today} />
            <Link
              href="/bills"
              className="mt-3 inline-block font-semibold underline underline-offset-4"
            >
              See all bills
            </Link>
          </div>
        </aside>
      )}
    </div>
  );
}
