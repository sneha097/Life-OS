import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole, authUid, authUsers } from "drizzle-orm/supabase";

import type { Draft } from "@/core/extraction/schema";
import type { Question } from "@/core/resolution/question";

export const extractionStatus = pgEnum("extraction_status", [
  "auto", // understood straight away
  "needs_input", // waiting for the user to answer a question
  "confirmed", // completed after the user answered
  "undone", // the user reversed it
]);

export const entityType = pgEnum("entity_type", ["person", "item", "provider"]);

export const transactionDirection = pgEnum("transaction_direction", [
  "in",
  "out",
]);

export const transactionKind = pgEnum("transaction_kind", [
  "expense",
  "income",
  "lend",
  "borrow",
  "repay",
]);

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () =>
  timestamp({ withTimezone: true }).notNull().defaultNow();
const userId = () =>
  uuid()
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" });

/** Row-level security: a signed-in user can only touch their own rows. */
const ownRowsOnly = (table: string) =>
  pgPolicy(`${table}_own_rows`, {
    for: "all",
    to: authenticatedRole,
    using: sql`user_id = ${authUid}`,
    withCheck: sql`user_id = ${authUid}`,
  });

/** Exactly what the user typed. Never edited. */
export const inputs = pgTable(
  "inputs",
  {
    id: id(),
    userId: userId(),
    rawText: text().notNull(),
    receivedAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("inputs_user_id_id_key").on(t.userId, t.id),
    index("inputs_user_received_idx").on(t.userId, t.receivedAt),
    ownRowsOnly("inputs"),
  ],
);

/** How LIFE OS understood an input, and any question it still has. */
export const extractions = pgTable(
  "extractions",
  {
    id: id(),
    userId: userId(),
    inputId: uuid().notNull(),
    status: extractionStatus().notNull(),
    draft: jsonb().$type<Draft>().notNull(),
    question: jsonb().$type<Question>(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("extractions_input_id_key").on(t.inputId),
    // Including user_id stops a row from pointing at another user's data.
    foreignKey({
      name: "extractions_input_fk",
      columns: [t.userId, t.inputId],
      foreignColumns: [inputs.userId, inputs.id],
    }).onDelete("cascade"),
    ownRowsOnly("extractions"),
  ],
);

/** People now; items and providers arrive in later phases. */
export const entities = pgTable(
  "entities",
  {
    id: id(),
    userId: userId(),
    type: entityType().notNull(),
    displayName: text().notNull(),
    aliases: text().array().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [
    unique("entities_user_id_id_key").on(t.userId, t.id),
    uniqueIndex("entities_user_type_name_key").on(
      t.userId,
      t.type,
      sql`lower(${t.displayName})`,
    ),
    ownRowsOnly("entities"),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: id(),
    userId: userId(),
    sourceInputId: uuid().notNull(),
    counterpartyId: uuid(),
    kind: transactionKind().notNull(),
    direction: transactionDirection().notNull(),
    /** Whole paise, so there is never a rounding error. */
    amountPaise: bigint({ mode: "number" }).notNull(),
    occurredOn: date({ mode: "string" }).notNull(),
    purpose: text(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: "transactions_input_fk",
      columns: [t.userId, t.sourceInputId],
      foreignColumns: [inputs.userId, inputs.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "transactions_counterparty_fk",
      columns: [t.userId, t.counterpartyId],
      foreignColumns: [entities.userId, entities.id],
    }),
    index("transactions_user_person_idx").on(
      t.userId,
      t.counterpartyId,
      t.occurredOn,
    ),
    index("transactions_source_input_idx").on(t.sourceInputId),
    check("transactions_amount_positive", sql`${t.amountPaise} > 0`),
    check(
      "transactions_person_required",
      sql`${t.kind} in ('expense', 'income') or ${t.counterpartyId} is not null`,
    ),
    check(
      "transactions_kind_direction",
      sql`(${t.kind} in ('expense', 'lend') and ${t.direction} = 'out')
        or (${t.kind} in ('income', 'borrow') and ${t.direction} = 'in')
        or ${t.kind} = 'repay'`,
    ),
    ownRowsOnly("transactions"),
  ],
);
