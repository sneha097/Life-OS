import "server-only";
import { desc, eq } from "drizzle-orm";

import type { Sealed, VaultHeader } from "@/core/vault/crypto";
import { asUser, type Transaction } from "@/server/db/as-user";
import { vaultItems, vaults } from "@/server/db/schema";
import type { ServiceContext } from "./context";

export type VaultItemKind = (typeof vaultItems.$inferSelect)["kind"];

/** An entry as the server sees it: scrambled. */
export interface SealedItem extends Sealed {
  id: string;
  createdAt: Date;
}

export async function getVaultHeader(
  tx: Transaction,
): Promise<VaultHeader | null> {
  const [vault] = await tx
    .select({
      salt: vaults.salt,
      iterations: vaults.iterations,
      wrappedKey: vaults.wrappedKey,
      wrapIv: vaults.wrapIv,
    })
    .from(vaults);
  return vault ?? null;
}

export async function getVaultPage(
  context: ServiceContext,
  kind: VaultItemKind,
): Promise<{ header: VaultHeader | null; items: SealedItem[] }> {
  return asUser(context.db, context.userId, async (tx) => {
    const [header, items] = await Promise.all([
      getVaultHeader(tx),
      tx
        .select({
          id: vaultItems.id,
          iv: vaultItems.iv,
          ciphertext: vaultItems.ciphertext,
          createdAt: vaultItems.createdAt,
        })
        .from(vaultItems)
        .where(eq(vaultItems.kind, kind))
        .orderBy(desc(vaultItems.createdAt)),
    ]);
    return { header, items };
  });
}

/** Returns false if there is one already: replacing it would lose its items. */
export async function saveVaultHeader(
  context: ServiceContext,
  header: VaultHeader,
): Promise<boolean> {
  const { db, userId } = context;
  const [created] = await asUser(db, userId, (tx) =>
    tx
      .insert(vaults)
      .values({ userId, ...header })
      .onConflictDoNothing()
      .returning({ userId: vaults.userId }),
  );
  return Boolean(created);
}

export async function saveVaultItem(
  context: ServiceContext,
  item: Sealed & { id: string; kind: VaultItemKind },
): Promise<void> {
  const { db, userId } = context;
  await asUser(db, userId, (tx) =>
    tx.insert(vaultItems).values({ userId, ...item }),
  );
}

export async function deleteVaultItem(
  context: ServiceContext,
  id: string,
): Promise<void> {
  await asUser(context.db, context.userId, (tx) =>
    tx.delete(vaultItems).where(eq(vaultItems.id, id)),
  );
}

/** For a forgotten passphrase. Everything in the locker and diary is lost. */
export async function destroyVault(context: ServiceContext): Promise<void> {
  const { db, userId } = context;
  await asUser(db, userId, (tx) =>
    tx.delete(vaults).where(eq(vaults.userId, userId)),
  );
}
