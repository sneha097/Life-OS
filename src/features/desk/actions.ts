"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { SAVE_LIMIT_REACHED, takeSaveTurn } from "@/server/ai/usage";

import { dateInTimeZone } from "@/core/dates";
import { checkSensitivity } from "@/core/memory/sensitive";
import { parseAmount } from "@/core/money";
import { getAiExtractor } from "@/server/ai/extract-with-ai";
import { getAiBillReader } from "@/server/ai/read-bill-with-ai";
import { getSmartSearch } from "@/server/ai/smart-search";
import {
  limitedBillReader,
  limitedExtractor,
  takeAiTurn,
} from "@/server/ai/usage";
import { readBill } from "@/server/files/read-bill";
import {
  detectFileType,
  MAX_FILE_BYTES,
  removeFiles,
  saveFile,
} from "@/server/files/storage";
import { getPublisher } from "@/server/reminders/providers";
import { queueReminders } from "@/server/reminders/queue";
import {
  getServiceContext,
  type ServiceContext,
} from "@/server/services/context";
import * as inbox from "@/server/services/inbox";
import * as memories from "@/server/services/memories";
import { getSettings } from "@/server/services/settings";
import { askNotes, indexNotes } from "@/server/services/smart-search";

const messageSchema = z.string().trim().min(1).max(1000);
const TOO_SENSITIVE =
  "That looks like something secret, so I didn't save it. Use the locker.";
const inputIdSchema = z.uuid();
const answerSchema = z.string().trim().min(1).max(200);
const billSchema = z.object({
  title: z.string().trim().min(1, "Give the bill a name.").max(60),
  amount: z.string().trim(),
  dueOn: z.iso.date("Choose the date it's due."),
});

/** Holds an error message to show, or null when it worked. */
export type ActionError = string | null;

/**
 * `isPlainNote` means the user saw our warning and said it isn't a secret. Card
 * numbers and payment PINs are refused either way.
 */
const chosenSchema = z.enum(inbox.MOVE_TARGETS).nullable();

/**
 * Saves a message. `chosen` is the place the user picked while writing; when
 * it's null, LIFE OS decides.
 */
export async function sendMessage(
  text: string,
  isPlainNote = false,
  chosen: string | null = null,
): Promise<ActionError> {
  const context = await getServiceContext();
  const message = messageSchema.safeParse(text);
  if (!message.success) return "Write between 1 and 1,000 characters.";
  if (!(await takeSaveTurn(context, "save"))) return SAVE_LIMIT_REACHED;

  // The browser checks this first. This is for when it somehow didn't.
  const sensitivity = checkSensitivity(message.data);
  if (sensitivity === "never" || (sensitivity === "secret" && !isPlainNote)) {
    return TOO_SENSITIVE;
  }

  const sent = await inbox.submitMessage(
    context,
    message.data,
    limitedExtractor(context, getAiExtractor()),
    chosenSchema.parse(chosen),
  );
  if (sent.intent === "recall") await askSmartly(context, sent.inputId);
  finish(context);
  return null;
}

/** Adds an answer by meaning, for those who turned Smart search on. */
async function askSmartly(context: ServiceContext, inputId: string) {
  const smart = getSmartSearch();
  if (!smart || !(await getSettings(context)).smartSearch) return;
  // Past today's limit, the word matches already saved are the answer.
  if (!(await takeAiTurn(context, "ask"))) return;
  try {
    await askNotes(context, inputId, smart);
  } catch (error) {
    // The word matches are already saved, so the user still gets a reply.
    // Only the error's name is logged: the question is private.
    console.error("Smart search failed:", (error as Error).name);
  }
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

  finish(context);
  return null;
}

export async function undo(inputId: string): Promise<void> {
  const context = await getServiceContext();
  await inbox.undoInput(context, inputIdSchema.parse(inputId));
  finish(context);
}

const moveSchema = z.enum(inbox.MOVE_TARGETS);

/** "Wrong place?": reads the message again as the user says. */
export async function move(inputId: string, to: string): Promise<void> {
  const context = await getServiceContext();
  await inbox.moveInput(
    context,
    inputIdSchema.parse(inputId),
    moveSchema.parse(to),
  );
  finish(context);
}

/** Deletes a message, what it created and its uploaded file. */
export async function forget(inputId: string): Promise<void> {
  const context = await getServiceContext();
  const path = await inbox.forgetInput(context, inputIdSchema.parse(inputId));
  if (path) await removeFiles([path]);
  finish(context);
}

const photoPlaceSchema = z.enum(["shelf", "bills"]);
const captionSchema = z.string().trim().max(500);

/**
 * A photo or PDF, with an optional caption. On the shelf it's kept as a note
 * with a picture. In Bills, the AI reads the bill for the user to check.
 */
export async function addPhoto(formData: FormData): Promise<ActionError> {
  const context = await getServiceContext();
  const file = formData.get("file");
  if (!(file instanceof File)) return "Choose a photo or PDF.";
  if (file.size > MAX_FILE_BYTES) {
    return "That file is over 4 MB. Try a photo, or a smaller PDF.";
  }
  if (!(await takeSaveTurn(context, "upload"))) return SAVE_LIMIT_REACHED;
  const place = photoPlaceSchema.safeParse(formData.get("place"));
  const caption = captionSchema.safeParse(formData.get("caption") ?? "");
  if (!place.success || !caption.success) return "Write a shorter note.";

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectFileType(bytes);
  if (!type) return "I can keep photos (JPG, PNG, WebP) and PDFs.";

  const inputId = crypto.randomUUID();
  const words = caption.data;
  if (place.data === "shelf") {
    const path = await saveFile(context.userId, inputId, bytes, type);
    const fallback = type === "application/pdf" ? "PDF" : "Photo";
    await keepOrRemove(path, () =>
      inbox.addPhotoNote(context, {
        inputId,
        caption: words || fallback,
        path,
        type,
      }),
    );
  } else {
    const today = dateInTimeZone(context.now, context.timeZone);
    // Storing and reading don't depend on each other, so do both at once.
    const [path, details] = await Promise.all([
      saveFile(context.userId, inputId, bytes, type),
      readBill(
        bytes,
        type,
        today,
        limitedBillReader(context, getAiBillReader()),
      ),
    ]);
    const name = words || file.name.slice(0, 120) || "Bill";
    await keepOrRemove(path, () =>
      inbox.addBillFile(context, { inputId, name, path, type }, details),
    );
  }
  finish(context);
  return null;
}

/** Doesn't leave a file in storage that no record points to. */
async function keepOrRemove(path: string, save: () => Promise<void>) {
  try {
    await save();
  } catch (error) {
    await removeFiles([path]);
    throw error;
  }
}

export async function saveBill(
  inputId: string,
  formData: FormData,
): Promise<ActionError> {
  const context = await getServiceContext();
  const bill = billSchema.safeParse(Object.fromEntries(formData));
  if (!bill.success) return bill.error.issues[0].message;

  const { title, amount, dueOn } = bill.data;
  const amountPaise = amount ? parseAmount(amount) : null;
  if (amount && amountPaise === null) return "Write the amount like 1850.";

  await inbox.confirmBill(context, inputIdSchema.parse(inputId), {
    title,
    amountPaise,
    dueOn,
  });
  finish(context);
  return null;
}

function finish(context: ServiceContext) {
  revalidatePath("/", "layout");

  // Runs once the reply has been sent, so nobody waits for it. If it fails,
  // the daily job picks the reminders up.
  after(async () => {
    const publish = getPublisher();
    if (publish) {
      await queueReminders(context.db, publish, context.now, context.userId);
    }
    // New notes get their vectors here, for those who chose Smart search.
    const smart = getSmartSearch();
    if (smart && (await getSettings(context)).smartSearch) {
      const allow = (count: number) => takeAiTurn(context, "index", count);
      await indexNotes(context, smart, allow).catch((error: Error) =>
        console.error("Indexing notes failed:", error.name),
      );
    }
  });
}

const noteSchema = z.string().trim().min(1).max(1000);

/** Changes a shelf note's words. Secrets are refused, as when writing. */
export async function editNote(
  inputId: string,
  text: string,
): Promise<ActionError> {
  const note = noteSchema.safeParse(text);
  if (!note.success) return "Write between 1 and 1,000 characters.";
  const sensitivity = checkSensitivity(note.data);
  if (sensitivity === "never" || sensitivity === "secret") return TOO_SENSITIVE;

  const context = await getServiceContext();
  const isSaved = await memories.editNote(
    context,
    inputIdSchema.parse(inputId),
    note.data,
  );
  if (!isSaved) return "That note isn't on your shelf any more.";
  finish(context);
  return null;
}
