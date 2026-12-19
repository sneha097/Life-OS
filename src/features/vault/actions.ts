"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  listSealed,
  MAX_FILE_BYTES,
  removeSealed,
  saveSealed,
  sealedPath,
} from "@/server/files/storage";
import { getServiceContext } from "@/server/services/context";
import * as vault from "@/server/services/vault";
import { vaultHeaderSchema, vaultItemSchema } from "./schemas";

// Everything these receive is already encrypted. The passphrase never arrives.

export async function createVaultAction(
  header: z.infer<typeof vaultHeaderSchema>,
): Promise<boolean> {
  const context = await getServiceContext();
  const isNew = await vault.saveVaultHeader(
    context,
    vaultHeaderSchema.parse(header),
  );
  revalidatePath("/", "layout");
  return isNew;
}

export async function addVaultItem(
  item: z.infer<typeof vaultItemSchema>,
): Promise<void> {
  const context = await getServiceContext();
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
  const context = await getServiceContext();
  await removeSealed(await listSealed(context.userId));
  await vault.destroyVault(context);
  revalidatePath("/", "layout");
}
