import "server-only";
import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";

import { dateInTimeZone } from "@/core/dates";
import {
  type AskNote,
  forSearch,
  fuseRankings,
  groundAnswer,
} from "@/core/memory/ask";
import type { Draft } from "@/core/extraction/schema";
import type { SmartSearch } from "@/server/ai/smart-search";
import { asUser } from "@/server/db/as-user";
import { extractions, inputs, noteVectors } from "@/server/db/schema";
import type { ServiceContext } from "./context";
import { getMemories } from "./memories";

/** The same messages that word search looks through. */
const SEARCHED = ["remember", "add_due", "log_transaction"];
const intent = sql<string>`${extractions.draft} ->> 'intent'`;
/** One request to Google holds at most this many notes. */
const BATCH = 50;
/** How many notes the AI reads before it answers. */
const NOTES_TO_READ = 8;

/**
 * Makes vectors for notes that don't have one yet, newest first. Runs after a
 * reply has been sent, so nobody waits for it. Returns how many it made.
 */
export async function indexNotes(
  context: ServiceContext,
  smart: SmartSearch,
  /** Says whether this many notes may still be sent today. */
  allow: (count: number) => Promise<boolean> = async () => true,
): Promise<number> {
  const { db, userId } = context;
  const waiting = await asUser(db, userId, (tx) =>
    tx
      .select({
        id: inputs.id,
        rawText: inputs.rawText,
        draft: extractions.draft,
      })
      .from(inputs)
      .innerJoin(extractions, eq(extractions.inputId, inputs.id))
      .leftJoin(noteVectors, eq(noteVectors.inputId, inputs.id))
      .where(
        and(
          eq(inputs.kind, "message"),
          ne(extractions.status, "undone"),
          inArray(intent, SEARCHED),
          isNull(noteVectors.inputId),
        ),
      )
      .orderBy(desc(inputs.receivedAt))
      .limit(BATCH),
  );
  if (waiting.length === 0 || !(await allow(waiting.length))) return 0;

  const vectors = await smart.embedNotes(
    waiting.map(({ rawText, draft }) => forSearch(noteText(rawText, draft))),
  );
  await asUser(db, userId, (tx) =>
    tx
      .insert(noteVectors)
      .values(
        waiting.map(({ id }, index) => ({
          inputId: id,
          userId,
          embedding: vectors[index],
          model: smart.model,
        })),
      )
      .onConflictDoNothing(),
  );
  return waiting.length;
}

/**
 * Answers a question from the user's notes. Word matches are already saved
 * with the question; this adds matches by meaning and a short written answer.
 * If anything fails, the word matches stay, so the user still gets a reply.
 */
export async function askNotes(
  context: ServiceContext,
  inputId: string,
  smart: SmartSearch,
): Promise<void> {
  const { db, userId, now, timeZone } = context;
  const [question] = await asUser(db, userId, (tx) =>
    tx
      .select({ text: inputs.rawText, draft: extractions.draft })
      .from(inputs)
      .innerJoin(extractions, eq(extractions.inputId, inputs.id))
      .where(and(eq(inputs.id, inputId), eq(intent, "recall"))),
  );
  if (!question) return;

  const byWords = question.draft.recalledIds ?? [];
  const vector = await smart.embedQuestion(forSearch(question.text));
  const notes = await asUser(db, userId, async (tx) => {
    // Named in full: the vector extension lives in Supabase's "extensions"
    // schema, which a signed-in user's search path may not include.
    const distance = sql`${noteVectors.embedding} operator(extensions.<=>) ${JSON.stringify(vector)}::extensions.vector`;
    const byMeaning = await tx
      .select({ id: noteVectors.inputId })
      .from(noteVectors)
      .innerJoin(extractions, eq(extractions.inputId, noteVectors.inputId))
      .where(
        and(
          eq(noteVectors.model, smart.model),
          ne(extractions.status, "undone"),
        ),
      )
      .orderBy(distance)
      .limit(NOTES_TO_READ);
    const ids = fuseRankings(
      byWords,
      byMeaning.map(({ id }) => id),
      NOTES_TO_READ,
    );
    const found = await getMemories(tx, context, ids);
    return ids.flatMap((id): AskNote[] => {
      const memory = found.get(id);
      return memory ? [memory] : [];
    });
  });
  if (notes.length === 0) return;

  const today = dateInTimeZone(now, timeZone);
  const result = groundAnswer(
    await smart.answer(question.text, notes, today),
    notes,
  );
  if (!result.answer) return; // the word matches, if any, still show

  const draft: Draft = {
    ...question.draft,
    answer: result.answer,
    recalledIds: result.noteIds,
  };
  await asUser(db, userId, (tx) =>
    tx
      .update(extractions)
      .set({ draft })
      .where(eq(extractions.inputId, inputId)),
  );
}

function noteText(rawText: string, draft: Draft): string {
  return draft.intent === "remember" ? (draft.purpose ?? rawText) : rawText;
}
