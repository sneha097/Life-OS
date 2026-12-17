import type { Metadata } from "next";

import { Composer } from "@/features/inbox/composer";
import { Feed } from "@/features/inbox/feed";
import { getServiceContext } from "@/server/services/context";
import { getFeed } from "@/server/services/feed";

export const metadata: Metadata = { title: "Inbox" };

export default async function InboxPage() {
  const items = await getFeed(await getServiceContext());

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
      <h1 className="sr-only">Life Inbox</h1>
      <Feed items={items} />
      <Composer showExamples={items.length === 0} />
    </main>
  );
}
