import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { dateInTimeZone } from "@/core/dates";
import { Shelf } from "@/features/shelf/shelf";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { listShelf } from "@/server/services/memories";

export const metadata: Metadata = { title: "Shelf" };

export default async function ShelfPage() {
  const context = await getServiceContext();
  const memories = await asUser(context.db, context.userId, (tx) =>
    listShelf(tx, context),
  );

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="mb-4 display text-4xl">Shelf</h1>
      <Slip>
        {memories.length > 0 ? (
          <Shelf
            memories={memories}
            today={dateInTimeZone(context.now, context.timeZone)}
          />
        ) : (
          <p>
            Your shelf is empty. Write something like “Parked at B2 pillar 14”
            on the home screen, and it will be here when you ask.
          </p>
        )}
      </Slip>
    </main>
  );
}
