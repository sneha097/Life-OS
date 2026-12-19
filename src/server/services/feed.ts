import "server-only";
import { asc, eq, inArray } from "drizzle-orm";

import type { BillDetails } from "@/core/bills/read-bill-text";
import { parseAmount } from "@/core/money";
import { toDisplayName } from "@/core/resolution/match-person";
import type { Question } from "@/core/resolution/question";
import { asUser, type Transaction } from "@/server/db/as-user";
import { entities, transactions } from "@/server/db/schema";
import type { Memory } from "@/core/memory/recall";
import type { ServiceContext } from "./context";
import { type Due, listDues } from "./dues";
import { listRecentInputs } from "./inbox";
import { getMemories } from "./memories";
import {
  getPersonLedgers,
  type LedgerEntry,
  listBalances,
  type PersonBalance,
  type PersonLedger,
} from "./ledger";

export type SavedTransaction = Omit<LedgerEntry, "sourceText"> & {
  personName: string | null;
  /** The bill this payment settled. */
  paidBillTitle: string | null;
};

export type Reply =
  | { type: "saved"; transaction: SavedTransaction }
  | { type: "due"; due: Omit<Due, "fileInputId"> }
  | { type: "question"; question: Question }
  | { type: "bill_details"; details: BillDetails }
  | { type: "person_history"; ledger: PersonLedger }
  | { type: "who_owes"; balances: PersonBalance[] }
  | { type: "whats_due"; dues: Due[] }
  | { type: "remembered"; text: string }
  | { type: "recalled"; memories: Memory[]; answer: string | null }
  | {
      type: "split";
      purpose: string | null;
      yoursPaise: number;
      owed: { name: string; amountPaise: number }[];
    }
  | { type: "undone" }
  | { type: "message"; text: string };

export interface FeedItem {
  inputId: string;
  text: string;
  receivedAt: Date;
  isFile: boolean;
  /** Set for a saved photo, to show it with its caption. */
  photoId: string | null;
  reply: Reply;
}

const FEED_SIZE = 30;

/** Recent messages with their replies, oldest first. */
export async function getFeed(context: ServiceContext): Promise<FeedItem[]> {
  return asUser(context.db, context.userId, async (tx) => {
    const [rows, dues] = await Promise.all([
      listRecentInputs(tx, FEED_SIZE),
      listDues(tx, context.now),
    ]);
    return buildFeed(tx, context, rows, dues);
  });
}

/** Balances and answers are worked out at load time, so they stay true. */
export async function buildFeed(
  tx: Transaction,
  context: ServiceContext,
  rows: InputRow[],
  dues: Due[],
): Promise<FeedItem[]> {
  const answers = await loadAnswers(tx, context, rows, dues);
  return rows.map((row) => ({
    inputId: row.id,
    text: row.rawText,
    receivedAt: row.receivedAt,
    isFile: row.kind === "file",
    photoId:
      row.kind === "file" && row.draft?.fileType?.startsWith("image/")
        ? row.id
        : null,
    reply: buildReply(row, answers),
  }));
}

export type InputRow = Awaited<ReturnType<typeof listRecentInputs>>[number];

interface Answers {
  splits: Map<string, SplitParts>;
  ledgers: Map<string, PersonLedger>;
  balances: PersonBalance[];
  dues: Due[];
  memories: Map<string, Memory>;
}

/** Loads live answers once each, however many times they were asked for. */
async function loadAnswers(
  tx: Transaction,
  context: ServiceContext,
  rows: InputRow[],
  dues: Due[],
): Promise<Answers> {
  const personIds = rows.flatMap(({ draft }) =>
    draft?.intent === "person_history" &&
    draft.personChoice?.type === "existing"
      ? [draft.personChoice.entityId]
      : [],
  );
  const asksWhoOwes = rows.some(({ draft }) => draft?.intent === "who_owes");

  const recalledIds = rows.flatMap(({ draft }) => draft?.recalledIds ?? []);
  const splitIds = rows.flatMap(({ id, draft, status }) =>
    draft?.intent === "split_bill" && status !== "undone" ? [id] : [],
  );

  const [ledgers, balances, memories, splits] = await Promise.all([
    getPersonLedgers(tx, [...new Set(personIds)]),
    asksWhoOwes ? listBalances(tx) : [],
    getMemories(tx, context, [...new Set(recalledIds)]),
    loadSplits(tx, splitIds),
  ]);
  return { splits, ledgers, balances, dues, memories };
}

function buildReply(row: InputRow, answers: Answers): Reply {
  const { draft, question, status, transaction, due } = row;

  if (!draft) {
    return message(
      "I saved this message but couldn't finish reading it. Please send it again.",
    );
  }
  if (status === "undone") return { type: "undone" };
  if (question?.field === "bill_details") {
    return {
      type: "bill_details",
      details: {
        title: draft.purpose,
        amountPaise: draft.amountText ? parseAmount(draft.amountText) : null,
        dueOn: draft.dueOn ?? null,
      },
    };
  }
  if (question) return { type: "question", question };
  if (due) return { type: "due", due };
  if (transaction) {
    return {
      type: "saved",
      transaction: {
        ...transaction,
        personName: row.personName,
        paidBillTitle: row.paidBillTitle,
      },
    };
  }

  const split = answers.splits.get(row.id);
  if (split) return { type: "split", purpose: draft.purpose, ...split };

  switch (draft.intent) {
    case "whats_due":
      return {
        type: "whats_due",
        dues: answers.dues.filter((item) => item.status === "pending"),
      };
    case "who_owes":
      return {
        type: "who_owes",
        balances: answers.balances.filter(
          (person) => person.balancePaise !== 0,
        ),
      };
    case "person_history": {
      const ledger =
        draft.personChoice?.type === "existing"
          ? answers.ledgers.get(draft.personChoice.entityId)
          : null;
      return ledger
        ? { type: "person_history", ledger }
        : message(
            `I don't have any records with ${toDisplayName(draft.personName ?? "that person")}.`,
          );
    }
    case "remember":
      return { type: "remembered", text: draft.purpose ?? row.rawText };
    case "recall": {
      const memories = (draft.recalledIds ?? []).flatMap(
        (id) => answers.memories.get(id) ?? [],
      );
      return memories.length > 0
        ? { type: "recalled", memories, answer: draft.answer ?? null }
        : message(
            "I don't have anything about that yet. Tell me once, and I'll know next time.",
          );
    }
    case "future_plan":
      return message(
        "That hasn't happened yet, so I left it out. To save it, add a day: “Remind me to call Mom tomorrow at 5pm”.",
      );
    case "multiple_amounts":
      return message(
        "I found more than one amount, so I didn't record anything. Send one at a time.",
      );
    default:
      return message(
        "I didn't get that, so I didn't record anything. Try “Lent Rahul 2000” or “Rent 12000 due on 1st”.",
      );
  }
}

const message = (text: string): Reply => ({ type: "message", text });

interface SplitParts {
  yoursPaise: number;
  owed: { name: string; amountPaise: number }[];
}

/** The records a split made, read back so the reply always matches them. */
async function loadSplits(
  tx: Transaction,
  inputIds: string[],
): Promise<Map<string, SplitParts>> {
  if (inputIds.length === 0) return new Map();
  const rows = await tx
    .select({
      inputId: transactions.sourceInputId,
      kind: transactions.kind,
      amountPaise: transactions.amountPaise,
      name: entities.displayName,
    })
    .from(transactions)
    .leftJoin(entities, eq(entities.id, transactions.counterpartyId))
    .where(inArray(transactions.sourceInputId, inputIds))
    .orderBy(asc(transactions.createdAt));

  const splits = new Map<string, SplitParts>();
  for (const row of rows) {
    const split = splits.get(row.inputId) ?? { yoursPaise: 0, owed: [] };
    if (row.kind === "expense") split.yoursPaise += row.amountPaise;
    else if (row.name) {
      split.owed.push({ name: row.name, amountPaise: row.amountPaise });
    }
    splits.set(row.inputId, split);
  }
  return splits;
}
