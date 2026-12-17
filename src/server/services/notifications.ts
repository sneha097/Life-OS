import "server-only";
import { eq } from "drizzle-orm";

import { asUser } from "@/server/db/as-user";
import { pushSubscriptions } from "@/server/db/schema";
import type { PushTarget } from "@/server/push/send";
import type { ServiceContext } from "./context";

/** Turns on notifications for one phone or browser. */
export async function addDevice(
  context: ServiceContext,
  target: PushTarget,
): Promise<void> {
  const { db, userId } = context;
  // Someone else may have used this phone before. Their reminders must stop
  // arriving here, and only system work can remove their row.
  await db
    .delete(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, target.endpoint));
  await asUser(db, userId, (tx) =>
    tx.insert(pushSubscriptions).values({ userId, ...target }),
  );
}

export async function removeDevice(
  context: ServiceContext,
  endpoint: string,
): Promise<void> {
  await asUser(context.db, context.userId, (tx) =>
    tx
      .delete(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, endpoint)),
  );
}
