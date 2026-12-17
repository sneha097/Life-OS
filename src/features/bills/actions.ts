"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getServiceContext } from "@/server/services/context";
import { markDone, reopen, stopRepeating } from "@/server/services/dues";

const idSchema = z.uuid();

export async function finishDue(dueId: string): Promise<void> {
  await markDone(await getServiceContext(), idSchema.parse(dueId));
  revalidatePath("/", "layout");
}

export async function reopenDue(dueId: string): Promise<void> {
  await reopen(await getServiceContext(), idSchema.parse(dueId));
  revalidatePath("/", "layout");
}

export async function stopRepeatingDue(dueId: string): Promise<void> {
  await stopRepeating(await getServiceContext(), idSchema.parse(dueId));
  revalidatePath("/", "layout");
}
