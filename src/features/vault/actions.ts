"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getServiceContext } from "@/server/services/context";
import * as vault from "@/server/services/vault";

const base64 = (maxLength: number) => z.base64().min(1).max(maxLength);
const headerSchema = z.object({
  salt: base64(64),
  iterations: z.int().min(600_000).max(10_000_000),
  wrappedKey: base64(128),
  wrapIv: base64(32),
});
const itemSchema = z.object({
  id: z.uuid(),
  kind: z.enum(["secret", "diary"]),
  iv: base64(32),
  ciphertext: base64(60_000),
});

// Everything these receive is already encrypted. The passphrase never arrives.

export async function createVaultAction(
  header: z.infer<typeof headerSchema>,
): Promise<boolean> {
  const context = await getServiceContext();
  const isNew = await vault.saveVaultHeader(
    context,
    headerSchema.parse(header),
  );
  revalidatePath("/", "layout");
  return isNew;
}

export async function addVaultItem(
  item: z.infer<typeof itemSchema>,
): Promise<void> {
  const context = await getServiceContext();
  await vault.saveVaultItem(context, itemSchema.parse(item));
  revalidatePath("/", "layout");
}

export async function removeVaultItem(id: string): Promise<void> {
  await vault.deleteVaultItem(await getServiceContext(), z.uuid().parse(id));
  revalidatePath("/", "layout");
}

export async function emptyVault(): Promise<void> {
  await vault.destroyVault(await getServiceContext());
  revalidatePath("/", "layout");
}
