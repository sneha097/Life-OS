import "server-only";
import {
  and,
  desc,
  eq,
  ilike,
  inArray,
  ne,
  or,
  type SQL,
  sql,
} from "drizzle-orm";

import { dateInTimeZone, type IsoDate } from "@/core/dates";
import { type Memory, recall, searchTerms } from "@/core/memory/recall";
import type { Transaction } from "@/server/db/as-user";
import { extractions, inputs } from "@/server/db/schema";
import type { ServiceContext } from "./context";

const intent = sql<string>`${extractions.draft} ->> 'intent'`;
const MAX_CANDIDATES = 200;
const SHELF_SIZE = 200;

/** Everything on the shelf, newest first. */
export async function listShelf(
  tx: Transaction,
  context: ServiceContext,
): Promise<Memory[]> {
  return load(tx, context, eq(intent, "remember"), SHELF_SIZE);
}

/**
 * Answers a question from what the user wrote. The database finds messages that
 * share a word, and the tested ranking in core picks the best few.
 */
export async function findMemories(
  tx: Transaction,
  context: ServiceContext,
  question: string,
  today: IsoDate,
): Promise<Memory[]> {
  const anyTerm = or(
    ...searchTerms(question).map((term) =>
      ilike(inputs.rawText, `%${term.replace(/[\\%_]/g, "\\$&")}%`),
    ),
  );
  const candidates = await load(
    tx,
    context,
    and(inArray(intent, ["remember", "add_due", "log_transaction"]), anyTerm),
    MAX_CANDIDATES,
  );
  return recall(question, candidates.reverse(), today);
}

export async function getMemories(
  tx: Transaction,
  context: ServiceContext,
  ids: string[],
): Promise<Map<string, Memory>> {
  if (ids.length === 0) return new Map();
  const memories = await load(tx, context, inArray(inputs.id, ids), ids.length);
  return new Map(memories.map((memory) => [memory.id, memory]));
}

async function load(
  tx: Transaction,
  { timeZone }: ServiceContext,
  condition: SQL | undefined,
  limit: number,
): Promise<Memory[]> {
  const rows = await tx
    .select({
      id: inputs.id,
      rawText: inputs.rawText,
      receivedAt: inputs.receivedAt,
      filePath: inputs.filePath,
      draft: extractions.draft,
    })
    .from(inputs)
    .innerJoin(extractions, eq(extractions.inputId, inputs.id))
    .where(and(ne(extractions.status, "undone"), condition))
    .orderBy(desc(inputs.receivedAt))
    .limit(limit);

  return rows.map(({ id, rawText, receivedAt, filePath, draft }) => ({
    id,
    text: draft.intent === "remember" ? (draft.purpose ?? rawText) : rawText,
    savedOn: dateInTimeZone(receivedAt, timeZone),
    photoId: filePath && draft.fileType?.startsWith("image/") ? id : null,
  }));
}
