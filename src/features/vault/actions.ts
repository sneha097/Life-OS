"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { siteUrl } from "@/core/site";
import { SAVE_LIMIT_REACHED, takeSaveTurn } from "@/server/ai/usage";
import { DEMO_BLOCKED, isDemo } from "@/features/demo/guard";

import type { RecoveryLock } from "@/core/vault/crypto";
import { requireUser } from "@/server/auth/session";
import { createSupabaseClient } from "@/server/auth/supabase";

import {
  listSealed,
  MAX_FILE_BYTES,
  removeSealed,
  saveSealed,
  sealedPath,
} from "@/server/files/storage";
import { getServiceContext } from "@/server/services/context";
import * as vault from "@/server/services/vault";
import { asUser } from "@/server/db/as-user";
import {
  hasFreshEmailLink,
  isRecoveryAvailable,
  openRecoveryKey,
  sealRecoveryKey,
} from "@/server/vault/recovery";
import {
  newPasskeySchema,
  newRecoverySchema,
  vaultHeaderSchema,
  vaultItemSchema,
} from "./schemas";

// Everything these receive is already encrypted. The passphrase never arrives.
// The one exception is a recovery key, which the server seals at once.

type NewRecovery = z.infer<typeof newRecoverySchema>;

export async function createVaultAction(
  header: z.infer<typeof vaultHeaderSchema>,
  recovery: NewRecovery | null = null,
): Promise<boolean> {
  const context = await getServiceContext();
  const isNew = await vault.saveVaultHeader(
    context,
    vaultHeaderSchema.parse(header),
    recovery && isRecoveryAvailable()
      ? toStored(context.userId, recovery)
      : null,
  );
  revalidatePath("/", "layout");
  return isNew;
}

/** The browser made a second lock after checking the passphrase. */
export async function turnOnRecovery(recovery: NewRecovery): Promise<boolean> {
  if (await isDemo()) return false;
  const context = await getServiceContext();
  if (!isRecoveryAvailable()) return false;
  const isOn = await vault.setRecovery(
    context,
    toStored(context.userId, recovery),
  );
  revalidatePath("/", "layout");
  return isOn;
}

export async function turnOffRecovery(): Promise<void> {
  if (await isDemo()) throw new Error(DEMO_BLOCKED);
  await vault.setRecovery(await getServiceContext(), null);
  revalidatePath("/", "layout");
}

/** Emails a login link that brings the user back to the recovery page. */
export async function sendRecoveryLink(): Promise<string | null> {
  const { email } = await requireUser();
  if (await isDemo()) return DEMO_BLOCKED;
  if (!email) return "Your account has no email address to send a link to.";
  const supabase = await createSupabaseClient();
  const site = siteUrl();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${site}/auth/locker`,
    },
  });
  if (!error) return null;
  return error.code === "over_email_send_rate_limit" ||
    error.code === "over_request_rate_limit"
    ? "A link was sent a moment ago. Wait a few minutes before asking again."
    : "We couldn't send the email. Try again in a moment.";
}

export type OpenedRecovery =
  | { status: "ready"; recoveryKey: string; lock: RecoveryLock }
  | { status: "needs-link" }
  | { status: "off" };

/**
 * Hands the recovery key to the browser, but only within half an hour of an
 * email link. The browser opens the locker with it and picks a new passphrase.
 */
export async function openRecovery(): Promise<OpenedRecovery> {
  const context = await getServiceContext();
  const stored = await asUser(context.db, context.userId, vault.getRecovery);
  if (!stored || !isRecoveryAvailable()) return { status: "off" };
  if (!(await hasFreshEmailLink(context.userId))) {
    return { status: "needs-link" };
  }
  return {
    status: "ready",
    recoveryKey: openRecoveryKey(context.userId, stored.sealedKey),
    lock: stored.lock,
  };
}

/** Saves the new passphrase lock and a new second lock. */
export async function finishRecovery(
  header: z.infer<typeof vaultHeaderSchema>,
  recovery: NewRecovery,
): Promise<boolean> {
  const context = await getServiceContext();
  if (!isRecoveryAvailable() || !(await hasFreshEmailLink(context.userId))) {
    return false;
  }
  await vault.replaceAfterRecovery(
    context,
    vaultHeaderSchema.parse(header),
    toStored(context.userId, recovery),
  );
  revalidatePath("/", "layout");
  return true;
}

function toStored(userId: string, recovery: NewRecovery): vault.StoredRecovery {
  const { lock, recoveryKey } = newRecoverySchema.parse(recovery);
  return { lock, sealedKey: sealRecoveryKey(userId, recoveryKey) };
}

export async function addVaultItem(
  item: z.infer<typeof vaultItemSchema>,
): Promise<void> {
  const context = await getServiceContext();
  if (!(await takeSaveTurn(context, "save"))) {
    throw new Error(SAVE_LIMIT_REACHED);
  }
  await vault.saveVaultItem(context, vaultItemSchema.parse(item));
  revalidatePath("/", "layout");
}

/**
 * Stores a photo that was encrypted on the device, for the entry with this
 * id. The entry itself is saved next, and says how to unlock it.
 */
export async function uploadSealedPhoto(formData: FormData): Promise<void> {
  const context = await getServiceContext();
  const id = z.uuid().parse(formData.get("id"));
  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size > MAX_FILE_BYTES + 64) {
    throw new Error("That photo is too large.");
  }
  if (!(await takeSaveTurn(context, "upload"))) {
    throw new Error(SAVE_LIMIT_REACHED);
  }
  await saveSealed(
    sealedPath(context.userId, id),
    new Uint8Array(await file.arrayBuffer()),
  );
}

export async function removeVaultItem(id: string): Promise<void> {
  const context = await getServiceContext();
  const itemId = z.uuid().parse(id);
  await vault.deleteVaultItem(context, itemId);
  await removeSealed([sealedPath(context.userId, itemId)]);
  revalidatePath("/", "layout");
}

export async function emptyVault(): Promise<void> {
  if (await isDemo()) throw new Error(DEMO_BLOCKED);
  const context = await getServiceContext();
  await removeSealed(await listSealed(context.userId));
  await vault.destroyVault(context);
  revalidatePath("/", "layout");
}

/** For the fingerprint button. The locked copies are useless without the device. */
export async function listPasskeysAction(): Promise<
  Pick<vault.StoredPasskey, "credentialId" | "salt" | "wrappedKey" | "iv">[]
> {
  const context = await getServiceContext();
  const passkeys = await asUser(context.db, context.userId, vault.listPasskeys);
  return passkeys.map(({ credentialId, salt, wrappedKey, iv }) => ({
    credentialId,
    salt,
    wrappedKey,
    iv,
  }));
}

export async function addPasskeyAction(
  passkey: z.infer<typeof newPasskeySchema>,
): Promise<boolean> {
  // A visitor's fingerprint would open the locker for no one else.
  if (await isDemo()) return false;
  const added = await vault.addPasskey(
    await getServiceContext(),
    newPasskeySchema.parse(passkey),
  );
  revalidatePath("/account");
  return added;
}

export async function removePasskeyAction(id: string): Promise<void> {
  await vault.removePasskey(await getServiceContext(), z.uuid().parse(id));
  revalidatePath("/account");
}
