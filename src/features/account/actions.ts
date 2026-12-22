"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO_BLOCKED, isDemo } from "@/features/demo/guard";

import { isUpiId } from "@/core/ask-back";

import { createSupabaseClient } from "@/server/auth/supabase";
import { listSealed, removeFiles, removeSealed } from "@/server/files/storage";
import { getPushSender, isPushService } from "@/server/push/send";
import * as account from "@/server/services/account";
import { getServiceContext } from "@/server/services/context";
import { addDevice, removeDevice } from "@/server/services/notifications";
import { changeSettings } from "@/server/services/settings";
import { vaultHeaderSchema } from "@/features/vault/schemas";

const key = z
  .string()
  .max(200)
  .regex(/^[\w-]+=*$/);
const deviceSchema = z.object({
  endpoint: z.string().max(1000).refine(isPushService),
  p256dh: key,
  auth: key,
});

/** Saves this device, and sends a first notification to prove it works. */
export async function turnOnNotifications(
  device: z.infer<typeof deviceSchema>,
): Promise<boolean> {
  // Visitors' phones would all get each other's reminders.
  if (await isDemo()) return false;
  const context = await getServiceContext();
  const target = deviceSchema.parse(device);
  const push = getPushSender();
  if (!push) return false;

  const result = await push(target, {
    title: "Notifications are on",
    body: "I'll remind you about bills and tasks here.",
    tag: "welcome",
    url: "/bills",
  });
  if (result === "gone") return false;
  await addDevice(context, target);
  return true;
}

export async function turnOffNotifications(endpoint: string): Promise<void> {
  await removeDevice(
    await getServiceContext(),
    z.string().max(1000).parse(endpoint),
  );
}

/** Receives the locked key again after it was re-locked in the browser. */
export async function saveNewVaultHeader(
  header: z.infer<typeof vaultHeaderSchema>,
): Promise<void> {
  if (await isDemo()) throw new Error(DEMO_BLOCKED);
  const context = await getServiceContext();
  await account.replaceVaultHeader(context, vaultHeaderSchema.parse(header));
  revalidatePath("/", "layout");
}

/** Returns false if it failed. On success it leaves for the front page. */
export async function deleteMyAccount(): Promise<false> {
  if (await isDemo()) return false;
  const context = await getServiceContext();
  try {
    // Files first: once the account is gone, nobody may remove them.
    await removeFiles(await account.listFilePaths(context));
    await removeSealed(await listSealed(context.userId));
    await account.deleteAccount(context);
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown error";
    console.error(`Deleting an account failed: ${reason}`);
    return false;
  }
  const supabase = await createSupabaseClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}

const settingsSchema = z
  .object({ smartSearch: z.boolean(), morningSummary: z.boolean() })
  .partial();

/** Saves the UPI ID for money reminders. Empty removes it. */
export async function saveUpiId(value: string): Promise<string | null> {
  const upiId = z.string().trim().max(320).parse(value).toLowerCase();
  if (upiId && !isUpiId(upiId)) {
    return "That doesn't look like a UPI ID. It's written like name@okaxis.";
  }
  const context = await getServiceContext();
  await changeSettings(context, { upiId: upiId || null });
  revalidatePath("/", "layout");
  return null;
}

/** Saves a choice from Account. Turning Smart search off deletes its vectors. */
export async function changeSetting(
  changes: z.infer<typeof settingsSchema>,
): Promise<void> {
  const context = await getServiceContext();
  await changeSettings(context, settingsSchema.parse(changes));
  revalidatePath("/", "layout");
}
