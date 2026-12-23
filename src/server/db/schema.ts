import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgPolicy,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  vector,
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
  "owe",
]);

export const inputKind = pgEnum("input_kind", ["message", "file"]);

/** A renewal is a document that expires: a passport, a licence, insurance. */
export const obligationKind = pgEnum("obligation_kind", [
  "bill",
  "task",
  "renewal",
]);

export const obligationStatus = pgEnum("obligation_status", [
  "pending",
  "done",
]);

export const vaultItemKind = pgEnum("vault_item_kind", ["secret", "diary"]);

export const repeatKind = pgEnum("repeat_kind", ["monthly", "yearly"]);

/** The size of each note's vector. Gemini can shorten its own to this. */
export const VECTOR_SIZE = 768;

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
    kind: inputKind().notNull().default("message"),
    /** The message, or the name of the uploaded file. */
    rawText: text().notNull(),
    /** Where the upload sits in Supabase Storage. */
    filePath: text(),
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

/** Anything due: bills to pay and things to remember. */
export const obligations = pgTable(
  "obligations",
  {
    id: id(),
    userId: userId(),
    sourceInputId: uuid().notNull(),
    kind: obligationKind().notNull(),
    title: text().notNull(),
    /** Empty for tasks, and for bills whose amount isn't known yet. */
    amountPaise: bigint({ mode: "number" }),
    dueOn: date({ mode: "string" }).notNull(),
    dueTime: time({ precision: 0 }),
    /** Finishing a repeating bill adds the next one. */
    repeats: repeatKind(),
    /** The day it was first due, so a bill for the 31st returns to the 31st. */
    repeatDay: integer(),
    /** The bill before this one, when it repeats. */
    previousId: uuid(),
    status: obligationStatus().notNull().default("pending"),
    doneAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("obligations_user_id_id_key").on(t.userId, t.id),
    foreignKey({
      name: "obligations_input_fk",
      columns: [t.userId, t.sourceInputId],
      foreignColumns: [inputs.userId, inputs.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "obligations_previous_fk",
      columns: [t.userId, t.previousId],
      foreignColumns: [t.userId, t.id],
    }),
    uniqueIndex("obligations_previous_key").on(t.previousId),
    index("obligations_user_due_idx").on(t.userId, t.status, t.dueOn),
    index("obligations_source_input_idx").on(t.sourceInputId),
    check("obligations_amount_positive", sql`${t.amountPaise} > 0`),
    check(
      "obligations_done_at_matches_status",
      sql`(${t.status} = 'done') = (${t.doneAt} is not null)`,
    ),
    ownRowsOnly("obligations"),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: id(),
    userId: userId(),
    sourceInputId: uuid().notNull(),
    counterpartyId: uuid(),
    /** The bill this payment settles. */
    obligationId: uuid(),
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
    foreignKey({
      name: "transactions_obligation_fk",
      columns: [t.userId, t.obligationId],
      foreignColumns: [obligations.userId, obligations.id],
    }),
    // A bill is paid once.
    uniqueIndex("transactions_obligation_key").on(t.obligationId),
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
    // Compared as text: a value added to an enum can't be used as one in the
    // same migration that adds it.
    check(
      "transactions_kind_direction",
      sql`(${t.kind} in ('expense', 'lend') and ${t.direction} = 'out')
        or (${t.kind} in ('income', 'borrow') and ${t.direction} = 'in')
        or ${t.kind}::text in ('repay', 'owe')`,
    ),
    ownRowsOnly("transactions"),
  ],
);

/** One email to send at one moment. */
export const reminders = pgTable(
  "reminders",
  {
    id: id(),
    userId: userId(),
    obligationId: uuid().notNull(),
    remindAt: timestamp({ withTimezone: true }).notNull(),
    /** When it was handed to QStash for delivery. */
    queuedAt: timestamp({ withTimezone: true }),
    /** When it was sent, or skipped because the bill was already paid. */
    handledAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: "reminders_obligation_fk",
      columns: [t.userId, t.obligationId],
      foreignColumns: [obligations.userId, obligations.id],
    }).onDelete("cascade"),
    index("reminders_waiting_idx")
      .on(t.remindAt)
      .where(sql`${t.handledAt} is null`),
    ownRowsOnly("reminders"),
  ],
);

/**
 * The lock for one user's locker and diary. The data key is encrypted with a
 * passphrase that never leaves their browser.
 */
export const vaults = pgTable(
  "vaults",
  {
    userId: userId().primaryKey(),
    salt: text().notNull(),
    iterations: integer().notNull(),
    wrappedKey: text().notNull(),
    wrapIv: text().notNull(),
    // Email recovery, when turned on: the second lock on the data key, and
    // its key sealed with a secret only the server has.
    recoveryWrappedKey: text(),
    recoveryIv: text(),
    recoverySealedKey: text(),
    createdAt: createdAt(),
  },
  () => [ownRowsOnly("vaults")],
);

/** A locker or diary entry. The server can't read it, and neither can we. */
export const vaultItems = pgTable(
  "vault_items",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => vaults.userId, { onDelete: "cascade" }),
    kind: vaultItemKind().notNull(),
    iv: text().notNull(),
    ciphertext: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("vault_items_user_kind_idx").on(t.userId, t.kind, t.createdAt),
    check("vault_items_size", sql`length(${t.ciphertext}) <= 60000`),
    ownRowsOnly("vault_items"),
  ],
);

/**
 * Fingerprint or face unlock for the locker. The passkey gives back a secret
 * only that phone or laptop can make, which locks a copy of the data key.
 * Without the device, this row is useless.
 */
export const vaultPasskeys = pgTable(
  "vault_passkeys",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => vaults.userId, { onDelete: "cascade" }),
    credentialId: text().notNull(),
    /** Sent to the passkey each time, so it gives back the same secret. */
    salt: text().notNull(),
    wrappedKey: text().notNull(),
    iv: text().notNull(),
    /** "Chrome on Windows", so people can tell their devices apart. */
    label: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("vault_passkeys_credential_key").on(t.userId, t.credentialId),
    ownRowsOnly("vault_passkeys"),
  ],
);

/** A phone or browser that asked for notifications. */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: id(),
    userId: userId(),
    endpoint: text().notNull(),
    p256dh: text().notNull(),
    auth: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("push_subscriptions_endpoint_key").on(t.userId, t.endpoint),
    ownRowsOnly("push_subscriptions"),
  ],
);

/** One row per user: the choices they made in Account. */
export const settings = pgTable(
  "settings",
  {
    userId: userId().primaryKey(),
    /** Sends notes to Google's AI to search them by meaning. Off until chosen. */
    smartSearch: boolean().notNull().default(false),
    /** A notification each morning when something is due that day. */
    morningSummary: boolean().notNull().default(true),
    /** Put in WhatsApp reminders, so a friend can pay back in one step. */
    upiId: text(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  () => [ownRowsOnly("settings")],
);

/**
 * A note's meaning as numbers, so "when is my train?" finds "PNR 4521890765".
 * Made only while Smart search is on, and deleted when it's turned off.
 */
export const noteVectors = pgTable(
  "note_vectors",
  {
    inputId: uuid().primaryKey(),
    userId: userId(),
    embedding: vector({ dimensions: VECTOR_SIZE }).notNull(),
    /** Vectors from different models can't be compared. */
    model: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: "note_vectors_input_fk",
      columns: [t.userId, t.inputId],
      foreignColumns: [inputs.userId, inputs.id],
    }).onDelete("cascade"),
    index("note_vectors_embedding_idx").using(
      "hnsw",
      t.embedding.op("vector_cosine_ops"),
    ),
    ownRowsOnly("note_vectors"),
  ],
);

/**
 * How many AI requests each person made each day, to keep costs fair. Only
 * the server touches it: users can neither read nor reset their own count,
 * so it has row-level security on and no policies at all.
 */
export const aiUsage = pgTable(
  "ai_usage",
  {
    userId: userId(),
    day: date({ mode: "string" }).notNull(),
    // AI calls, plus saves and uploads, which are capped too.
    kind: text({
      enum: ["read", "bill", "ask", "index", "save", "upload"],
    }).notNull(),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day, t.kind] })],
).enableRLS();

// Family space: notes and bills shared by a few people. Joining, leaving and
// invites go through checked server code. What members can see is guarded by
// row-level security, set up by hand in the family access migration.

export const familyRole = pgEnum("family_role", ["owner", "member"]);

export const families = pgTable("families", {
  id: id(),
  name: text().notNull(),
  createdAt: createdAt(),
}).enableRLS();

export const familyMembers = pgTable(
  "family_members",
  {
    familyId: uuid()
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    userId: userId(),
    role: familyRole().notNull().default("member"),
    /** What the family calls this person. */
    name: text().notNull(),
    joinedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.familyId, t.userId] }),
    // One family each keeps things simple to understand.
    uniqueIndex("family_members_user_key").on(t.userId),
  ],
).enableRLS();

/** Only the server reads these, so nobody can list someone else's codes. */
export const familyInvites = pgTable("family_invites", {
  id: id(),
  familyId: uuid()
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  /** The link holds the code. We keep only its hash. */
  codeHash: text().notNull().unique(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  usedAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
}).enableRLS();

const familyId = () =>
  uuid()
    .notNull()
    .references(() => families.id, { onDelete: "cascade" });

/** Whoever wrote it. Stays when they leave, so the note keeps its author. */
const writtenBy = () =>
  uuid().references(() => authUsers.id, { onDelete: "set null" });

export const familyNotes = pgTable(
  "family_notes",
  {
    id: id(),
    familyId: familyId(),
    text: text().notNull(),
    addedBy: writtenBy(),
    updatedBy: writtenBy(),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("family_notes_family_idx").on(t.familyId, t.updatedAt),
    check("family_notes_size", sql`length(${t.text}) between 1 and 2000`),
  ],
).enableRLS();

export const familyBills = pgTable(
  "family_bills",
  {
    id: id(),
    familyId: familyId(),
    title: text().notNull(),
    amountPaise: bigint({ mode: "number" }),
    dueOn: date({ mode: "string" }).notNull(),
    /** Marking a monthly bill paid moves it to next month. */
    repeats: repeatKind(),
    addedBy: writtenBy(),
    /** Who paid it last, and when. */
    paidBy: writtenBy(),
    paidAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("family_bills_family_idx").on(t.familyId, t.dueOn),
    check("family_bills_amount_positive", sql`${t.amountPaise} > 0`),
    check("family_bills_title_size", sql`length(${t.title}) between 1 and 200`),
  ],
).enableRLS();
