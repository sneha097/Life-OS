"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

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

export async function removeVaultItem(id: string): Promise<void> {
  await vault.deleteVaultItem(await getServiceContext(), z.uuid().parse(id));
  revalidatePath("/", "layout");
}

export async function emptyVault(): Promise<void> {
  await vault.destroyVault(await getServiceContext());
  revalidatePath("/", "layout");
}
