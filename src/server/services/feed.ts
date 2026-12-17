import "server-only";
import { eq, inArray } from "drizzle-orm";

import { toDisplayName } from "@/core/resolution/match-person";
import type { Question } from "@/core/resolution/question";
import { asUser, type Transaction } from "@/server/db/as-user";
import { entities, transactions } from "@/server/db/schema";
import type { ServiceContext } from "./context";
import { listRecentInputs } from "./inbox";
import {
  getPersonLedger,
  type LedgerEntry,
  listBalances,
  type PersonBalance,
  type PersonLedger,
} from "./ledger";

export type SavedTransaction = Omit<LedgerEntry, "sourceText"> & {
  personName: string | null;
};

export type Reply =
  | { type: "saved"; transaction: SavedTransaction }
  | { type: "question"; question: Question }
  | { type: "person_history"; ledger: PersonLedger }
  | { type: "who_owes"; balances: PersonBalance[] }
  | { type: "undone" }
  | { type: "message"; text: string };

export interface FeedItem {
  inputId: string;
  text: string;
  receivedAt: Date;
  reply: Reply;
}

const FEED_SIZE = 30;

/** The conversation. Every balance in it is calculated at load time. */
export async function getFeed(context: ServiceContext): Promise<FeedItem[]> {
  return asUser(context.db, context.userId, async (tx) => {
    const rows = await listRecentInputs(tx, FEED_SIZE);
    const saved = await savedTransactions(
      tx,
      rows.map((row) => row.id),
    );

    const items: FeedItem[] = [];
    for (const row of rows) {
      items.push({
        inputId: row.id,
        text: row.rawText,
        receivedAt: row.receivedAt,
        reply: await buildReply(tx, row, saved.get(row.id)),
      });
    }
    return items;
  });
}

type InputRow = Awaited<ReturnType<typeof listRecentInputs>>[number];

async function buildReply(
  tx: Transaction,
  row: InputRow,
  transaction: SavedTransaction | undefined,
): Promise<Reply> {
  const { draft, question, status } = row;

  if (!draft) {
    return message(
      "I saved this message but couldn't finish reading it. Please send it again.",
    );
  }
  if (status === "undone") return { type: "undone" };
  if (question) return { type: "question", question };
  if (transaction) return { type: "saved", transaction };

  switch (draft.intent) {
    case "who_owes": {
      const balances = await listBalances(tx);
      return {
        type: "who_owes",
        balances: balances.filter((balance) => balance.balancePaise !== 0),
      };
    }
    case "person_history": {
      const ledger =
        draft.personChoice?.type === "existing"
          ? await getPersonLedger(tx, draft.personChoice.entityId)
          : null;
      return ledger
        ? { type: "person_history", ledger }
        : message(
            `I don't have any records with ${toDisplayName(draft.personName ?? "that person")}.`,
          );
    }
    case "future_plan":
      return message(
        "This hasn't happened yet, so I didn't record it. Bills and reminders are coming in the next version.",
      );
    case "multiple_amounts":
      return message(
        "I found more than one amount, so I didn't record anything. Send one payment at a time.",
      );
    default:
      return message(
        "I didn't understand that, so I didn't record anything. Try “Lent Rahul 2000” or “Spent 450 on groceries”.",
      );
  }
}

async function savedTransactions(
  tx: Transaction,
  inputIds: string[],
): Promise<Map<string, SavedTransaction>> {
  if (inputIds.length === 0) return new Map();

  const rows = await tx
    .select({
      inputId: transactions.sourceInputId,
      id: transactions.id,
      kind: transactions.kind,
      direction: transactions.direction,
      amountPaise: transactions.amountPaise,
      occurredOn: transactions.occurredOn,
      purpose: transactions.purpose,
      personName: entities.displayName,
    })
    .from(transactions)
    .leftJoin(entities, eq(entities.id, transactions.counterpartyId))
    .where(inArray(transactions.sourceInputId, inputIds));

  return new Map(
    rows.map(({ inputId, ...transaction }) => [inputId, transaction]),
  );
}

const message = (text: string): Reply => ({ type: "message", text });
