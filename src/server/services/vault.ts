import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";

import type { RecoveryLock, Sealed, VaultHeader } from "@/core/vault/crypto";
import { asUser, type Transaction } from "@/server/db/as-user";
import { vaultItems, vaultPasskeys, vaults } from "@/server/db/schema";
import type { ServiceContext } from "./context";

export type VaultItemKind = (typeof vaultItems.$inferSelect)["kind"];

/** The second lock, with its key still sealed by the server. */
export interface StoredRecovery {
  lock: RecoveryLock;
  sealedKey: string;
}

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

export async function getRecovery(
  tx: Transaction,
): Promise<StoredRecovery | null> {
  const [row] = await tx
    .select({
      wrappedKey: vaults.recoveryWrappedKey,
      iv: vaults.recoveryIv,
      sealedKey: vaults.recoverySealedKey,
    })
    .from(vaults);
  if (!row?.wrappedKey || !row.iv || !row.sealedKey) return null;
  return {
    lock: { wrappedKey: row.wrappedKey, iv: row.iv },
    sealedKey: row.sealedKey,
  };
}

export async function getVaultPage(
  context: ServiceContext,
  kind: VaultItemKind,
): Promise<{
  header: VaultHeader | null;
  hasRecovery: boolean;
  items: SealedItem[];
}> {
  return asUser(context.db, context.userId, async (tx) => {
    const [header, recovery, items] = await Promise.all([
      getVaultHeader(tx),
      getRecovery(tx),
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
    return { header, hasRecovery: recovery !== null, items };
  });
}

/** Returns false if there is one already: replacing it would lose its items. */
export async function saveVaultHeader(
  context: ServiceContext,
  header: VaultHeader,
  recovery: StoredRecovery | null = null,
): Promise<boolean> {
  const { db, userId } = context;
  const [created] = await asUser(db, userId, (tx) =>
    tx
      .insert(vaults)
      .values({ userId, ...header, ...recoveryColumns(recovery) })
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

/** Turns email recovery on (with a new second lock) or off (with null). */
export async function setRecovery(
  context: ServiceContext,
  recovery: StoredRecovery | null,
): Promise<boolean> {
  const { db, userId } = context;
  const changed = await asUser(db, userId, (tx) =>
    tx
      .update(vaults)
      .set(recoveryColumns(recovery))
      .where(eq(vaults.userId, userId))
      .returning({ userId: vaults.userId }),
  );
  return changed.length > 0;
}

/**
 * After an email recovery: the new passphrase lock and a new second lock, in
 * one step, so the locker is never left with only one of them.
 */
export async function replaceAfterRecovery(
  context: ServiceContext,
  header: VaultHeader,
  recovery: StoredRecovery,
): Promise<void> {
  const { db, userId } = context;
  await asUser(db, userId, (tx) =>
    tx
      .update(vaults)
      .set({ ...header, ...recoveryColumns(recovery) })
      .where(eq(vaults.userId, userId)),
  );
}

function recoveryColumns(recovery: StoredRecovery | null) {
  return {
    recoveryWrappedKey: recovery?.lock.wrappedKey ?? null,
    recoveryIv: recovery?.lock.iv ?? null,
    recoverySealedKey: recovery?.sealedKey ?? null,
  };
}

/** For a forgotten passphrase. Everything in the locker and diary is lost. */
export async function destroyVault(context: ServiceContext): Promise<void> {
  const { db, userId } = context;
  await asUser(db, userId, (tx) =>
    tx.delete(vaults).where(eq(vaults.userId, userId)),
  );
}

/** A fingerprint or face unlock, with the data key still locked. */
export interface StoredPasskey {
  id: string;
  credentialId: string;
  salt: string;
  wrappedKey: string;
  iv: string;
  label: string;
  createdAt: Date;
}

export function listPasskeys(tx: Transaction): Promise<StoredPasskey[]> {
  return tx
    .select({
      id: vaultPasskeys.id,
      credentialId: vaultPasskeys.credentialId,
      salt: vaultPasskeys.salt,
      wrappedKey: vaultPasskeys.wrappedKey,
      iv: vaultPasskeys.iv,
      label: vaultPasskeys.label,
      createdAt: vaultPasskeys.createdAt,
    })
    .from(vaultPasskeys)
    .orderBy(asc(vaultPasskeys.createdAt));
}

/** Most people have a phone and a laptop. Ten is plenty. */
const MAX_PASSKEYS = 10;

export async function addPasskey(
  context: ServiceContext,
  passkey: Omit<StoredPasskey, "id" | "createdAt">,
): Promise<boolean> {
  const { db, userId } = context;
  return asUser(db, userId, async (tx) => {
    if ((await listPasskeys(tx)).length >= MAX_PASSKEYS) return false;
    const added = await tx
      .insert(vaultPasskeys)
      .values({ userId, ...passkey })
      .onConflictDoNothing()
      .returning({ id: vaultPasskeys.id });
    return added.length > 0;
  });
}

export async function removePasskey(
  context: ServiceContext,
  id: string,
): Promise<void> {
  const { db, userId } = context;
  await asUser(db, userId, (tx) =>
    tx
      .delete(vaultPasskeys)
      .where(and(eq(vaultPasskeys.id, id), eq(vaultPasskeys.userId, userId))),
  );
}
