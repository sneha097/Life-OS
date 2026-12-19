import "server-only";
import { eq } from "drizzle-orm";

import { asUser, type Transaction } from "@/server/db/as-user";
import { noteVectors, settings } from "@/server/db/schema";
import type { ServiceContext } from "./context";

export interface Settings {
  smartSearch: boolean;
  morningSummary: boolean;
  upiId: string | null;
}

/** Until someone changes a setting, they have no row and get these. */
export const DEFAULT_SETTINGS: Settings = {
  smartSearch: false,
  morningSummary: true,
  upiId: null,
};

export async function readSettings(tx: Transaction): Promise<Settings> {
  const [row] = await tx
    .select({
      smartSearch: settings.smartSearch,
      morningSummary: settings.morningSummary,
      upiId: settings.upiId,
    })
    .from(settings);
  return row ?? DEFAULT_SETTINGS;
}

export async function getSettings(context: ServiceContext): Promise<Settings> {
  return asUser(context.db, context.userId, readSettings);
}

/** Turning Smart search off also deletes every note's vector. */
export async function changeSettings(
  context: ServiceContext,
  changes: Partial<Settings>,
): Promise<void> {
  const { db, userId, now } = context;
  await asUser(db, userId, async (tx) => {
    const next = { ...(await readSettings(tx)), ...changes, updatedAt: now };
    await tx
      .insert(settings)
      .values({ userId, ...next })
      .onConflictDoUpdate({ target: settings.userId, set: next });
    if (changes.smartSearch === false) {
      await tx.delete(noteVectors).where(eq(noteVectors.userId, userId));
    }
  });
}
