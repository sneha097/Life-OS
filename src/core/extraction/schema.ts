import { z } from "zod";

import { MOVEMENT_NAMES } from "@/core/movements";

export const INTENTS = [
  "log_transaction",
  "person_history",
  "who_owes",
  "add_due",
  "whats_due",
  "remember",
  "recall",
  "future_plan",
  "multiple_amounts",
  "split_bill",
  "unsupported",
] as const;

/**
 * What a message says, in the user's own words. The *Text fields are copied
 * from the message and turned into values by code, so neither the rules nor
 * the AI ever produce a number or a date. `null` means "not stated".
 */
export const extractionSchema = z.object({
  intent: z.enum(INTENTS),
  movement: z
    .enum(MOVEMENT_NAMES)
    .nullable()
    .describe("null when the message doesn't make the type clear"),
  direction: z
    .enum(["in", "out"])
    .nullable()
    .describe("out: money left the user. in: money reached the user."),
  amountText: z
    .string()
    .nullable()
    .describe("The amount exactly as written, such as '2k'"),
  personName: z
    .string()
    .nullable()
    .describe("The other person's name exactly as written"),
  dateText: z
    .string()
    .nullable()
    .describe("The date words exactly as written, such as 'kal'"),
  timeText: z
    .string()
    .nullable()
    .describe("The clock time exactly as written, such as '5pm'"),
  purpose: z
    .string()
    .nullable()
    .describe("What the money, bill or reminder is for, in a few words"),
  dueKind: z
    .enum(["bill", "task", "renewal"])
    .nullable()
    .describe(
      "Only for add_due. bill: money to pay. renewal: a document that expires, such as a passport, licence or insurance. task: anything else.",
    ),
  splitWith: z
    .array(z.string().max(60))
    .max(10)
    .nullable()
    .describe(
      "Only for split_bill: the other people's names exactly as written, not the writer",
    ),
  repeats: z
    .enum(["monthly", "yearly"])
    .nullable()
    .describe("Only for add_due, and only when the message says it repeats"),
});

export type Extraction = z.infer<typeof extractionSchema>;

/** An extraction plus the answers the user has given to our questions. */
export const draftSchema = extractionSchema.extend({
  source: z.enum(["rules", "ai"]),
  personChoice: z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("existing"), entityId: z.uuid() }),
      z.object({ type: z.literal("new") }),
    ])
    .nullable(),
  occurredOn: z.iso.date().nullable(),
  // Added in Phase 2. Drafts saved before then don't have these.
  billChoice: z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("existing"), billId: z.uuid() }),
      z.object({ type: z.literal("none") }),
    ])
    .nullish(),
  dueOn: z.iso.date().nullish(),
  dueTime: z.string().nullish(),
  amountUnknown: z.boolean().nullish(),
  // Added in Phase 3: the messages that answer a "recall" question.
  recalledIds: z.array(z.uuid()).nullish(),
  // Added in Phase 5: what LIFE OS first made of a message the user moved.
  // Each one is a sentence the rules read wrongly.
  movedFrom: z.enum(INTENTS).nullish(),
  // Added in Phase 5: Smart search's short answer, from recalledIds alone.
  answer: z.string().nullish(),
  // Added with photos: what was uploaded, so a photo can be shown as one.
  fileType: z
    .enum(["application/pdf", "image/jpeg", "image/png", "image/webp"])
    .nullish(),
});

export type Draft = z.infer<typeof draftSchema>;

export const EMPTY_EXTRACTION: Extraction = {
  intent: "unsupported",
  movement: null,
  direction: null,
  amountText: null,
  personName: null,
  dateText: null,
  timeText: null,
  purpose: null,
  dueKind: null,
  splitWith: null,
  repeats: null,
};
