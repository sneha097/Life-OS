import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { BillDetails } from "@/core/bills/read-bill-text";
import { dateInTimeZone, type IsoDate } from "@/core/dates";
import {
  type AiExtractor,
  extract,
  needsAi,
  readWithoutAi,
} from "@/core/extraction/extract";
import { type Draft, EMPTY_EXTRACTION } from "@/core/extraction/schema";
import { findAmounts, formatPaise, parseAmount } from "@/core/money";
import type { FileType } from "@/server/files/storage";
import { MOVEMENTS } from "@/core/movements";
import { matchPerson, toDisplayName } from "@/core/resolution/match-person";
import { splitEvenly } from "@/core/split";
import type { Question } from "@/core/resolution/question";
import {
  applyAnswer,
  resolveKnownPerson,
  type ResolvedTransaction,
  resolveTransaction,
} from "@/core/resolution/resolve";
import { type ResolvedDue, resolveDue } from "@/core/resolution/resolve-due";
import { asUser, type Transaction } from "@/server/db/as-user";
import {
  entities,
  extractions,
  inputs,
  obligations,
  transactions,
} from "@/server/db/schema";
import type { ServiceContext } from "./context";
import {
  dueColumns,
  finishDue,
  listOpenBills,
  saveDue,
  unfinishDues,
} from "./dues";
import { findMemories } from "./memories";
import { listPeople, savePerson } from "./people";

interface Input {
  id: string;
  receivedAt: Date;
}

interface Outcome {
  draft: Draft;
  question: Question | null;
}

/**
 * Saves the message, works out what it means, then records it or asks. When
 * the user chose a place while writing, that place wins and no AI is asked.
 */
export async function submitMessage(
  context: ServiceContext,
  text: string,
  askAi: AiExtractor | null,
  chosen: MoveTarget | null = null,
): Promise<{ inputId: string; intent: Draft["intent"] }> {
  const { db, userId, now } = context;
  const input: Input = { id: crypto.randomUUID(), receivedAt: now };
  const saveInput = (tx: Transaction) =>
    tx.insert(inputs).values({ ...input, userId, rawText: text });

  if (chosen || !askAi || !needsAi(text)) {
    // Nothing slow to wait for, so one transaction does everything.
    const read = readWithoutAi(text);
    const draft =
      chosen && placeOf(read.intent) !== chosen
        ? movedDraft(text, read, chosen)
        : read;
    await asUser(db, userId, async (tx) => {
      await saveInput(tx);
      await recordNew(tx, context, input, draft);
    });
    return { inputId: input.id, intent: draft.intent };
  }

  // The AI can be slow or fail. Save the message first so it's never lost, and
  // don't hold a database connection open while waiting.
  await asUser(db, userId, saveInput);
  const draft = await extract(text, askAi);
  await asUser(db, userId, (tx) => recordNew(tx, context, input, draft));
  return { inputId: input.id, intent: draft.intent };
}

/** Returns false if the answer doesn't fit the question. */
export async function answerQuestion(
  context: ServiceContext,
  inputId: string,
  answer: string,
): Promise<boolean> {
  return asUser(context.db, context.userId, async (tx) => {
    const pending = await lockPending(tx, inputId);
    if (!pending?.question) return true; // already answered

    const today = dateInTimeZone(context.now, context.timeZone);
    const draft = applyAnswer(pending.draft, pending.question, answer, today);
    if (!draft) return false;

    const outcome = await interpret(tx, context, pending.input, draft);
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

/**
 * A photo kept on the shelf, such as an outfit to post later. Its caption is
 * the note, so it can be found by asking.
 */
export async function addPhotoNote(
  context: ServiceContext,
  file: { inputId: string; caption: string; path: string; type: FileType },
): Promise<void> {
  const { db, userId, now } = context;
  await asUser(db, userId, async (tx) => {
    await tx.insert(inputs).values({
      id: file.inputId,
      userId,
      kind: "file",
      rawText: file.caption,
      filePath: file.path,
      receivedAt: now,
    });
    await tx.insert(extractions).values({
      userId,
      inputId: file.inputId,
      status: "confirmed",
      draft: {
        ...EMPTY_EXTRACTION,
        intent: "remember",
        source: "rules",
        personChoice: null,
        occurredOn: null,
        purpose: file.caption,
        fileType: file.type,
      },
    });
  });
}

/** Saves an uploaded bill with what we read, for the user to check. */
export async function addBillFile(
  context: ServiceContext,
  file: { inputId: string; name: string; path: string; type: FileType },
  details: BillDetails,
): Promise<void> {
  const { db, userId, now } = context;
  await asUser(db, userId, async (tx) => {
    await tx.insert(inputs).values({
      id: file.inputId,
      userId,
      kind: "file",
      rawText: file.name,
      filePath: file.path,
      receivedAt: now,
    });
    await tx.insert(extractions).values({
      userId,
      inputId: file.inputId,
      status: "needs_input",
      draft: {
        ...EMPTY_EXTRACTION,
        intent: "add_due",
        dueKind: "bill",
        source: "ai",
        personChoice: null,
        occurredOn: null,
        purpose: details.title,
        amountText:
          details.amountPaise === null
            ? null
            : formatPaise(details.amountPaise),
        dueOn: details.dueOn,
        fileType: file.type,
      },
      question: {
        field: "bill_details",
        prompt: "Check this before I save it.",
        options: [],
        input: null,
      },
    });
  });
}

/** Saves an uploaded bill once the user has checked the details. */
export async function confirmBill(
  context: ServiceContext,
  inputId: string,
  bill: Pick<ResolvedDue, "title" | "amountPaise" | "dueOn">,
): Promise<void> {
  await asUser(context.db, context.userId, async (tx) => {
    const pending = await lockPending(tx, inputId);
    if (pending?.question?.field !== "bill_details") return;

    await saveDue(tx, context, inputId, {
      ...bill,
      kind: "bill",
      dueTime: null,
      repeats: null,
    });
    await tx
      .update(extractions)
      .set({ status: "confirmed", question: null })
      .where(eq(extractions.id, pending.id));
  });
}

export const MOVE_TARGETS = ["shelf", "bills", "money"] as const;
export type MoveTarget = (typeof MOVE_TARGETS)[number];

/**
 * "Wrong place?": undoes what LIFE OS made of a message and reads it again as
 * the user says. Anything still missing, such as a date, is asked for.
 */
export async function moveInput(
  context: ServiceContext,
  inputId: string,
  to: MoveTarget,
): Promise<void> {
  await asUser(context.db, context.userId, async (tx) => {
    const [row] = await tx
      .select({
        id: extractions.id,
        draft: extractions.draft,
        rawText: inputs.rawText,
        kind: inputs.kind,
        receivedAt: inputs.receivedAt,
      })
      .from(extractions)
      .innerJoin(inputs, eq(inputs.id, extractions.inputId))
      .where(eq(extractions.inputId, inputId))
      .for("update", { of: extractions });
    if (!row || row.kind === "file") return;

    await undoIn(tx, inputId);
    const draft = movedDraft(row.rawText, row.draft, to);
    const outcome = await interpret(
      tx,
      context,
      { id: inputId, receivedAt: row.receivedAt },
      draft,
    );
    await tx
      .update(extractions)
      .set({
        status: outcome.question ? "needs_input" : "confirmed",
        ...outcome,
      })
      .where(eq(extractions.id, row.id));
  });
}

/** Where a reading puts a message, if it's kept anywhere. */
function placeOf(intent: Draft["intent"]): MoveTarget | null {
  switch (intent) {
    case "remember":
      return "shelf";
    case "add_due":
      return "bills";
    case "log_transaction":
    case "split_bill":
      return "money";
    default:
      return null;
  }
}

function movedDraft(text: string, old: Draft, to: MoveTarget): Draft {
  const amounts = findAmounts(text);
  const base: Draft = {
    ...EMPTY_EXTRACTION,
    source: old.source,
    personChoice: null,
    occurredOn: null,
    movedFrom: old.movedFrom ?? old.intent,
    amountText: amounts.length === 1 ? amounts[0].text : null,
  };
  switch (to) {
    case "shelf":
      return { ...base, intent: "remember", amountText: null, purpose: text };
    case "money":
      return { ...base, intent: "log_transaction", personName: old.personName };
    case "bills":
      return {
        ...base,
        intent: "add_due",
        dueKind: base.amountText ? "bill" : "task",
        purpose: old.intent === "remember" ? null : old.purpose,
        dateText: old.dateText,
        timeText: old.timeText,
        repeats: old.repeats,
      };
  }
}

/** Removes everything recorded from a message. The message itself stays. */
export async function undoInput(
  context: ServiceContext,
  inputId: string,
): Promise<void> {
  await asUser(context.db, context.userId, (tx) => undoIn(tx, inputId));
}

/**
 * Deletes a message and everything made from it, for good. Returns the path of
 * its uploaded file, so the caller can delete that too.
 */
export async function forgetInput(
  context: ServiceContext,
  inputId: string,
): Promise<string | null> {
  return asUser(context.db, context.userId, async (tx) => {
    await undoIn(tx, inputId);
    const [gone] = await tx
      .delete(inputs)
      .where(eq(inputs.id, inputId))
      .returning({ filePath: inputs.filePath });
    return gone?.filePath ?? null;
  });
}

async function undoIn(tx: Transaction, inputId: string): Promise<void> {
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
  if (!undone) return;

  const removed = await tx
    .delete(transactions)
    .where(eq(transactions.sourceInputId, inputId))
    .returning({ billId: transactions.obligationId });

  // If this message paid a bill, the bill is due again.
  await unfinishDues(
    tx,
    removed.flatMap(({ billId }) => billId ?? []),
  );

  // If this message added a bill, keep any payment the user typed for it.
  const own = tx
    .select({ id: obligations.id })
    .from(obligations)
    .where(eq(obligations.sourceInputId, inputId));
  await tx
    .update(transactions)
    .set({ obligationId: null })
    .where(inArray(transactions.obligationId, own));
  await tx.delete(obligations).where(eq(obligations.sourceInputId, inputId));
}

/** Recent messages with what each one created, in a single query. */
export async function listRecentInputs(tx: Transaction, limit: number) {
  const paidBill = alias(obligations, "paid_bill");
  const rows = await tx
    .select({
      id: inputs.id,
      kind: inputs.kind,
      rawText: inputs.rawText,
      receivedAt: inputs.receivedAt,
      status: extractions.status,
      draft: extractions.draft,
      question: extractions.question,
      transaction: {
        id: transactions.id,
        kind: transactions.kind,
        direction: transactions.direction,
        amountPaise: transactions.amountPaise,
        occurredOn: transactions.occurredOn,
        purpose: transactions.purpose,
      },
      personName: entities.displayName,
      paidBillTitle: paidBill.title,
      due: dueColumns,
    })
    .from(inputs)
    .leftJoin(extractions, eq(extractions.inputId, inputs.id))
    // A repeating bill can have many payments and many due dates. Show the
    // message once: its own transaction, and the first bill it added.
    .leftJoin(
      transactions,
      and(
        eq(transactions.sourceInputId, inputs.id),
        sql`${extractions.draft} ->> 'intent' = 'log_transaction'`,
      ),
    )
    .leftJoin(entities, eq(entities.id, transactions.counterpartyId))
    .leftJoin(paidBill, eq(paidBill.id, transactions.obligationId))
    .leftJoin(
      obligations,
      and(
        eq(obligations.sourceInputId, inputs.id),
        isNull(obligations.previousId),
      ),
    )
    .orderBy(desc(inputs.receivedAt), desc(inputs.createdAt))
    .limit(limit);
  return rows.reverse(); // oldest first, like a chat
}

/** The lock stops a double click from recording something twice. */
async function lockPending(tx: Transaction, inputId: string) {
  const [pending] = await tx
    .select({
      id: extractions.id,
      draft: extractions.draft,
      question: extractions.question,
      input: { id: inputs.id, receivedAt: inputs.receivedAt },
    })
    .from(extractions)
    .innerJoin(inputs, eq(inputs.id, extractions.inputId))
    .where(
      and(
        eq(extractions.inputId, inputId),
        eq(extractions.status, "needs_input"),
      ),
    )
    .for("update", { of: extractions });
  return pending;
}

async function recordNew(
  tx: Transaction,
  context: ServiceContext,
  input: Input,
  draft: Draft,
): Promise<void> {
  const outcome = await interpret(tx, context, input, draft);
  await tx.insert(extractions).values({
    userId: context.userId,
    inputId: input.id,
    status: outcome.question ? "needs_input" : "auto",
    ...outcome,
  });
}

async function interpret(
  tx: Transaction,
  context: ServiceContext,
  input: Input,
  draft: Draft,
): Promise<Outcome> {
  const { receivedAt } = input;
  const { timeZone } = context;

  switch (draft.intent) {
    case "log_transaction": {
      const [people, openBills] = await Promise.all([
        draft.personName ? listPeople(tx) : [],
        draft.movement === "expense" ? listOpenBills(tx) : [],
      ]);
      const result = resolveTransaction(draft, {
        people,
        openBills,
        receivedAt,
        timeZone,
      });
      if (result.status === "ask") return { draft, question: result.question };
      await saveTransaction(tx, context, input.id, result.transaction);
      return { draft, question: null };
    }

    case "add_due": {
      const result = resolveDue(draft, { receivedAt, timeZone });
      if (result.status === "ask") return { draft, question: result.question };
      await saveDue(tx, context, input.id, result.due);
      return { draft, question: null };
    }

    case "split_bill": {
      const totalPaise = draft.amountText
        ? parseAmount(draft.amountText)
        : null;
      const names = uniqueNames(draft.splitWith ?? []);
      if (!totalPaise || names.length === 0) {
        // Not enough to split: read it as a payment, which asks for the rest.
        return interpret(tx, context, input, {
          ...draft,
          intent: "log_transaction",
          movement: "expense",
          direction: "out",
          personName: names[0] ?? null,
          splitWith: null,
        });
      }
      await saveSplit(tx, context, input.id, {
        totalPaise,
        names,
        purpose: draft.purpose,
        occurredOn: dateInTimeZone(receivedAt, timeZone),
      });
      return { draft, question: null };
    }

    case "person_history": {
      const person = resolveKnownPerson(draft, await listPeople(tx));
      if (person.status === "ask") return { draft, question: person.question };
      if (person.status === "unknown") return { draft, question: null };
      // Remember who was meant, so the answer can always be recalculated.
      const personChoice = { type: "existing", entityId: person.id } as const;
      return { draft: { ...draft, personChoice }, question: null };
    }

    case "recall": {
      const today = dateInTimeZone(receivedAt, timeZone);
      const found = await findMemories(tx, context, draft.purpose ?? "", today);
      const recalledIds = found.map((memory) => memory.id);
      return { draft: { ...draft, recalledIds }, question: null };
    }

    default:
      return { draft, question: null };
  }
}

/**
 * One message, several records: the writer's share as spending, and what each
 * of the others now owes. Undo removes them all together.
 */
async function saveSplit(
  tx: Transaction,
  context: ServiceContext,
  sourceInputId: string,
  split: {
    totalPaise: number;
    names: string[];
    purpose: string | null;
    occurredOn: IsoDate;
  },
): Promise<void> {
  const { userId } = context;
  const { yoursPaise, eachPaise } = splitEvenly(
    split.totalPaise,
    split.names.length,
  );
  const people = await listPeople(tx);
  const purpose = split.purpose ? toSentence(split.purpose) : "Split";
  const base = { userId, sourceInputId, occurredOn: split.occurredOn };

  if (yoursPaise > 0) {
    await tx.insert(transactions).values({
      ...base,
      kind: "expense",
      direction: "out",
      amountPaise: yoursPaise,
      purpose: `${purpose}, your share`,
    });
  }
  if (eachPaise === 0) return;
  for (const name of split.names) {
    const match = matchPerson(name, people);
    const counterpartyId = await savePerson(
      tx,
      userId,
      match.status === "found"
        ? { type: "existing", id: match.person.id, newAlias: null }
        : { type: "create", displayName: toDisplayName(name) },
    );
    await tx.insert(transactions).values({
      ...base,
      counterpartyId,
      kind: "owe",
      direction: "out",
      amountPaise: eachPaise,
      purpose: `${purpose}, split`,
    });
  }
}

function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names
    .map((name) => name.trim())
    .filter((name) => {
      const key = name.toLowerCase();
      if (!name || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function toSentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

async function saveTransaction(
  tx: Transaction,
  context: ServiceContext,
  sourceInputId: string,
  transaction: ResolvedTransaction,
): Promise<void> {
  const { userId } = context;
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
    obligationId: transaction.paysBillId,
  });
  if (transaction.paysBillId) {
    await finishDue(tx, context, transaction.paysBillId);
  }
}
