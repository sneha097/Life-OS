import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";

import { dateInTimeZone } from "@/core/dates";
import { type AiExtractor, extract } from "@/core/extraction/extract";
import type { Draft } from "@/core/extraction/schema";
import { MOVEMENTS } from "@/core/movements";
import type { Question } from "@/core/resolution/question";
import {
  applyAnswer,
  resolveKnownPerson,
  type ResolvedTransaction,
  resolveTransaction,
} from "@/core/resolution/resolve";
import { asUser, type Transaction } from "@/server/db/as-user";
import { extractions, inputs, transactions } from "@/server/db/schema";
import type { ServiceContext } from "./context";
import { listPeople, savePerson } from "./people";

interface Input {
  id: string;
  receivedAt: Date;
}

interface Outcome {
  draft: Draft;
  question: Question | null;
}

/** Saves the message, works out what it means, then records it or asks. */
export async function submitMessage(
  context: ServiceContext,
  text: string,
  askAi: AiExtractor | null,
): Promise<void> {
  const { db, userId, now } = context;

  // Saved first and on its own, so a later failure never loses the message.
  const [input] = await asUser(db, userId, (tx) =>
    tx
      .insert(inputs)
      .values({ userId, rawText: text, receivedAt: now })
      .returning({ id: inputs.id, receivedAt: inputs.receivedAt }),
  );

  // Outside any transaction: an AI call must not hold a connection open.
  const draft = await extract(text, askAi);

  await asUser(db, userId, async (tx) => {
    const outcome = await interpret(tx, context, input, draft);
    await tx.insert(extractions).values({
      userId,
      inputId: input.id,
      status: outcome.question ? "needs_input" : "auto",
      ...outcome,
    });
  });
}

/** Returns false if the answer doesn't fit the question. */
export async function answerQuestion(
  context: ServiceContext,
  inputId: string,
  answer: string,
): Promise<boolean> {
  return asUser(context.db, context.userId, async (tx) => {
    // The lock stops a double click from recording the transaction twice.
    const [pending] = await tx
      .select({
        id: extractions.id,
        draft: extractions.draft,
        question: extractions.question,
      })
      .from(extractions)
      .where(
        and(
          eq(extractions.inputId, inputId),
          eq(extractions.status, "needs_input"),
        ),
      )
      .for("update");
    if (!pending?.question) return true; // already answered

    const [input] = await tx
      .select({ id: inputs.id, receivedAt: inputs.receivedAt })
      .from(inputs)
      .where(eq(inputs.id, inputId));

    const today = dateInTimeZone(context.now, context.timeZone);
    const draft = applyAnswer(pending.draft, pending.question, answer, today);
    if (!draft) return false;

    const outcome = await interpret(tx, context, input, draft);
    await tx
      .update(extractions)
      .set({
        status: outcome.question ? "needs_input" : "confirmed",
        ...outcome,
      })
      .where(eq(extractions.id, pending.id));
    return true;
  });
}

/** Removes the records made from a message. The message itself stays. */
export async function undoInput(
  context: ServiceContext,
  inputId: string,
): Promise<void> {
  await asUser(context.db, context.userId, async (tx) => {
    const [undone] = await tx
      .update(extractions)
      .set({ status: "undone", question: null })
      .where(
        and(
          eq(extractions.inputId, inputId),
          inArray(extractions.status, ["auto", "confirmed", "needs_input"]),
        ),
      )
      .returning({ inputId: extractions.inputId });
    if (undone) {
      await tx
        .delete(transactions)
        .where(eq(transactions.sourceInputId, inputId));
    }
  });
}

export async function listRecentInputs(tx: Transaction, limit: number) {
  const rows = await tx
    .select({
      id: inputs.id,
      rawText: inputs.rawText,
      receivedAt: inputs.receivedAt,
      status: extractions.status,
      draft: extractions.draft,
      question: extractions.question,
    })
    .from(inputs)
    .leftJoin(extractions, eq(extractions.inputId, inputs.id))
    .orderBy(desc(inputs.receivedAt), desc(inputs.createdAt))
    .limit(limit);
  return rows.reverse(); // oldest first, like a chat
}

async function interpret(
  tx: Transaction,
  context: ServiceContext,
  input: Input,
  draft: Draft,
): Promise<Outcome> {
  if (draft.intent === "log_transaction") {
    const resolution = resolveTransaction(draft, {
      people: await listPeople(tx),
      receivedAt: input.receivedAt,
      timeZone: context.timeZone,
    });
    if (resolution.status === "ask") {
      return { draft, question: resolution.question };
    }
    await saveTransaction(tx, context.userId, input.id, resolution.transaction);
    return { draft, question: null };
  }

  if (draft.intent === "person_history") {
    const person = resolveKnownPerson(draft, await listPeople(tx));
    if (person.status === "ask") return { draft, question: person.question };
    if (person.status === "found") {
      // Remember who was meant, so the answer can always be recalculated.
      const personChoice = { type: "existing", entityId: person.id } as const;
      return { draft: { ...draft, personChoice }, question: null };
    }
  }

  return { draft, question: null };
}

async function saveTransaction(
  tx: Transaction,
  userId: string,
  sourceInputId: string,
  transaction: ResolvedTransaction,
): Promise<void> {
  const { kind, direction } = MOVEMENTS[transaction.movement];
  await tx.insert(transactions).values({
    userId,
    sourceInputId,
    counterpartyId: transaction.person
      ? await savePerson(tx, userId, transaction.person)
      : null,
    kind,
    direction,
    amountPaise: transaction.amountPaise,
    occurredOn: transaction.occurredOn,
    purpose: transaction.purpose,
  });
}
