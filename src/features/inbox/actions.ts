"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getAiExtractor } from "@/server/ai/extract-with-ai";
import { getServiceContext } from "@/server/services/context";
import * as inbox from "@/server/services/inbox";

const messageSchema = z.string().trim().min(1).max(1000);
const inputIdSchema = z.uuid();
const answerSchema = z.string().trim().min(1).max(200);

/** Holds an error message to show, or null when it worked. */
export type ActionError = string | null;

export async function sendMessage(text: string): Promise<ActionError> {
  const context = await getServiceContext();
  const message = messageSchema.safeParse(text);
  if (!message.success) return "Write between 1 and 1,000 characters.";

  await inbox.submitMessage(context, message.data, getAiExtractor());
  refresh();
  return null;
}

export async function sendAnswer(
  inputId: string,
  answer: string,
): Promise<ActionError> {
  const context = await getServiceContext();
  const id = inputIdSchema.parse(inputId);
  const value = answerSchema.safeParse(answer);

  const fits =
    value.success && (await inbox.answerQuestion(context, id, value.data));
  if (!fits) return "I couldn't use that answer. Try a simpler one.";

  refresh();
  return null;
}

export async function undo(inputId: string): Promise<void> {
  const context = await getServiceContext();
  await inbox.undoInput(context, inputIdSchema.parse(inputId));
  refresh();
}

function refresh() {
  revalidatePath("/inbox");
  revalidatePath("/people", "layout");
}
