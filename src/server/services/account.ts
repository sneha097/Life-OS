import "server-only";
import { asc, eq, isNotNull } from "drizzle-orm";
import { authUsers } from "drizzle-orm/supabase";

import type { VaultHeader } from "@/core/vault/crypto";
import { asUser } from "@/server/db/as-user";
import {
  entities,
  inputs,
  obligations,
  transactions,
  vaultItems,
  vaults,
} from "@/server/db/schema";
import type { ServiceContext } from "./context";
import { leaveFamily } from "./family";

/** Everything the user saved. Locker and diary entries stay encrypted. */
export async function exportData(context: ServiceContext) {
  return asUser(context.db, context.userId, async (tx) => {
    const [messages, people, money, bills, vault, sealed] = await Promise.all([
      tx
        .select({ text: inputs.rawText, writtenAt: inputs.receivedAt })
        .from(inputs)
        .orderBy(asc(inputs.receivedAt)),
      tx.select({ id: entities.id, name: entities.displayName }).from(entities),
      tx
        .select({
          kind: transactions.kind,
          direction: transactions.direction,
          amountPaise: transactions.amountPaise,
          date: transactions.occurredOn,
          personId: transactions.counterpartyId,
          purpose: transactions.purpose,
        })
        .from(transactions)
        .orderBy(asc(transactions.occurredOn)),
      tx
        .select({
          title: obligations.title,
          amountPaise: obligations.amountPaise,
          dueOn: obligations.dueOn,
          repeats: obligations.repeats,
          status: obligations.status,
        })
        .from(obligations)
        .orderBy(asc(obligations.dueOn)),
      tx.select().from(vaults),
      tx.select().from(vaultItems),
    ]);
    return {
      exportedAt: context.now,
      messages,
      people,
      money,
      bills,
      lockerAndDiary: { key: vault.at(0) ?? null, encryptedEntries: sealed },
    };
  });
}

/** Swaps the locked key after a passphrase change. Entries don't change. */
export async function replaceVaultHeader(
  context: ServiceContext,
  header: VaultHeader,
): Promise<void> {
  const { db, userId } = context;
  await asUser(db, userId, (tx) =>
    tx.update(vaults).set(header).where(eq(vaults.userId, userId)),
  );
}

/** Uploaded files live in storage, so they have to be removed separately. */
export async function listFilePaths(
  context: ServiceContext,
): Promise<string[]> {
  const rows = await asUser(context.db, context.userId, (tx) =>
    tx
      .select({ path: inputs.filePath })
      .from(inputs)
      .where(isNotNull(inputs.filePath)),
  );
  return rows.flatMap(({ path }) => path ?? []);
}

/**
 * Deletes the account. Every table refers to the user with "on delete cascade",
 * so all their rows go with it. Users can't touch auth.users themselves, so
 * this is system work, and it only ever uses the signed-in user's own id.
 */
export async function deleteAccount(context: ServiceContext): Promise<void> {
  // Hands the family space on to someone else first, if they run one.
  await leaveFamily(context);
  await context.db.delete(authUsers).where(eq(authUsers.id, context.userId));
}
