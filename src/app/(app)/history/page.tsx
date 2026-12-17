import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { dateInTimeZone } from "@/core/dates";
import { Feed } from "@/features/desk/feed";
import { getServiceContext } from "@/server/services/context";
import { getFeed } from "@/server/services/feed";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const context = await getServiceContext();
  const items = await getFeed(context);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="display text-4xl">What you wrote</h1>
      <p className="mt-1 mb-5 text-lg">
        Your last 30 messages, newest first. Locker and diary entries never show
        up here.
      </p>
      {items.length > 0 ? (
        <Feed
          items={items.toReversed()}
          today={dateInTimeZone(context.now, context.timeZone)}
        />
      ) : (
        <Slip>
          <p>Nothing yet.</p>
        </Slip>
      )}
    </main>
  );
}
