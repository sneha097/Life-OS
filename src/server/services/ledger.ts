import "server-only";
import { and, desc, eq, gte, inArray, lt, sql, type SQL } from "drizzle-orm";

import type { IsoDate } from "@/core/dates";
import type { Expense } from "@/core/spending";
import type { Direction, TransactionKind } from "@/core/movements";
import type { Transaction } from "@/server/db/as-user";
import { entities, inputs, transactions } from "@/server/db/schema";

export interface LedgerEntry {
  id: string;
  kind: TransactionKind;
  direction: Direction;
  amountPaise: number;
  occurredOn: string;
  purpose: string | null;
  /** The message this record came from: its evidence. */
  sourceText: string;
}

export interface PersonBalance {
  personId: string;
  name: string;
  /** Positive: they owe the user. Negative: the user owes them. */
  balancePaise: number;
}

export interface PersonLedger extends PersonBalance {
  /** Spending with this person. Not part of the balance. */
  expensesPaise: number;
  entries: LedgerEntry[];
}

/**
 * Balances are always calculated here, in SQL, and never stored. Money out
 * (lent, paid back, "owes you") raises what they owe. Money in (borrowed,
 * repaid, "you owe") lowers it.
 */
const balancePaise = sumPaise(sql`case
  when ${transactions.kind} not in ('lend', 'borrow', 'repay', 'owe') then 0
  when ${transactions.direction} = 'out' then ${transactions.amountPaise}
  else -${transactions.amountPaise}
end`);

const expensesPaise = sumPaise(sql`case
  when ${transactions.kind} = 'expense' then ${transactions.amountPaise}
  else 0
end`);

export async function listBalances(tx: Transaction): Promise<PersonBalance[]> {
  return tx
    .select({
      personId: entities.id,
      name: entities.displayName,
      balancePaise,
    })
    .from(entities)
    .innerJoin(transactions, eq(transactions.counterpartyId, entities.id))
    .where(eq(entities.type, "person"))
    .groupBy(entities.id, entities.displayName)
    .orderBy(desc(sql`abs(${balancePaise})`), entities.displayName);
}

export async function getPersonLedger(
  tx: Transaction,
  personId: string,
): Promise<PersonLedger | null> {
  return (await getPersonLedgers(tx, [personId])).get(personId) ?? null;
}

/** Loads any number of ledgers with two queries, sent together. */
export async function getPersonLedgers(
  tx: Transaction,
  personIds: string[],
): Promise<Map<string, PersonLedger>> {
  if (personIds.length === 0) return new Map();

  const [summaries, entries] = await Promise.all([
    tx
      .select({
        personId: entities.id,
        name: entities.displayName,
        balancePaise,
        expensesPaise,
      })
      .from(entities)
      .leftJoin(transactions, eq(transactions.counterpartyId, entities.id))
      .where(and(inArray(entities.id, personIds), eq(entities.type, "person")))
      .groupBy(entities.id, entities.displayName),
    tx
      .select({
        personId: transactions.counterpartyId,
        id: transactions.id,
        kind: transactions.kind,
        direction: transactions.direction,
        amountPaise: transactions.amountPaise,
        occurredOn: transactions.occurredOn,
        purpose: transactions.purpose,
        sourceText: inputs.rawText,
      })
      .from(transactions)
      .innerJoin(inputs, eq(inputs.id, transactions.sourceInputId))
      .where(inArray(transactions.counterpartyId, personIds))
      .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt)),
  ]);

  const entriesByPerson = Map.groupBy(entries, (entry) => entry.personId);
  return new Map(
    summaries.map((summary) => [
      summary.personId,
      { ...summary, entries: entriesByPerson.get(summary.personId) ?? [] },
    ]),
  );
}

export interface Spending {
  totalPaise: number;
  entries: (LedgerEntry & { personName: string | null })[];
}

/** Everything spent since a date, newest first. */
export async function getSpending(
  tx: Transaction,
  since: IsoDate,
): Promise<Spending> {
  const isRecentExpense = and(
    eq(transactions.kind, "expense"),
    gte(transactions.occurredOn, since),
  );
  const [[total], entries] = await Promise.all([
    tx
      .select({ totalPaise: expensesPaise })
      .from(transactions)
      .where(isRecentExpense),
    tx
      .select({
        id: transactions.id,
        kind: transactions.kind,
        direction: transactions.direction,
        amountPaise: transactions.amountPaise,
        occurredOn: transactions.occurredOn,
        purpose: transactions.purpose,
        sourceText: inputs.rawText,
        personName: entities.displayName,
      })
      .from(transactions)
      .innerJoin(inputs, eq(inputs.id, transactions.sourceInputId))
      .leftJoin(entities, eq(entities.id, transactions.counterpartyId))
      .where(isRecentExpense)
      .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
      .limit(100),
  ]);
  return { totalPaise: total.totalPaise, entries };
}

function sumPaise(value: SQL) {
  return sql<number>`coalesce(sum(${value}), 0)::bigint`.mapWith(Number);
}

/** Every expense in a month, "YYYY-MM", in the words it was written with. */
export async function listMonthExpenses(
  tx: Transaction,
  month: string,
): Promise<Expense[]> {
  const from = `${month}-01`;
  const [year, number] = month.split("-").map(Number);
  const to = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 10);
  const rows = await tx
    .select({
      purpose: transactions.purpose,
      sourceText: inputs.rawText,
      amountPaise: transactions.amountPaise,
    })
    .from(transactions)
    .innerJoin(inputs, eq(inputs.id, transactions.sourceInputId))
    .where(
      and(
        eq(transactions.kind, "expense"),
        gte(transactions.occurredOn, from),
        lt(transactions.occurredOn, to),
      ),
    );
  return rows.map(({ purpose, sourceText, amountPaise }) => ({
    label: purpose ?? sourceText,
    // The words the user wrote say the most about where it went.
    text: [purpose, sourceText].filter(Boolean).join(" "),
    amountPaise,
  }));
}
