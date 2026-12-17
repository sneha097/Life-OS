import "server-only";

import type { BillDetails } from "@/core/bills/read-bill-text";
import { parseAmount } from "@/core/money";
import { toDisplayName } from "@/core/resolution/match-person";
import type { Question } from "@/core/resolution/question";
import { asUser, type Transaction } from "@/server/db/as-user";
import type { ServiceContext } from "./context";
import { type Due, listDues } from "./dues";
import { listRecentInputs } from "./inbox";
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
  | { type: "undone" }
  | { type: "message"; text: string };

export interface FeedItem {
  inputId: string;
  text: string;
  isFile: boolean;
  reply: Reply;
}

export interface Home {
  items: FeedItem[];
  dues: Due[];
}

const FEED_SIZE = 30;

/** The inbox page. Every balance in it is calculated at load time. */
export async function getHome(context: ServiceContext): Promise<Home> {
  return asUser(context.db, context.userId, async (tx) => {
    const [rows, dues] = await Promise.all([
      listRecentInputs(tx, FEED_SIZE),
      listDues(tx, context.now),
    ]);
    const answers = await loadAnswers(tx, rows, dues);

    return {
      dues: answers.dues,
      items: rows.map((row) => ({
        inputId: row.id,
        text: row.rawText,
        isFile: row.kind === "file",
        reply: buildReply(row, answers),
      })),
    };
  });
}

type InputRow = Awaited<ReturnType<typeof listRecentInputs>>[number];

interface Answers {
  ledgers: Map<string, PersonLedger>;
  balances: PersonBalance[];
  dues: Due[];
}

/** Loads live answers once each, however many times they were asked for. */
async function loadAnswers(
  tx: Transaction,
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

  const [ledgers, balances] = await Promise.all([
    getPersonLedgers(tx, [...new Set(personIds)]),
    asksWhoOwes ? listBalances(tx) : [],
  ]);
  return { ledgers, balances, dues };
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
