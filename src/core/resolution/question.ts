import { z } from "zod";

/** A question LIFE OS asks instead of guessing. Stored until answered. */
export const questionSchema = z.object({
  field: z.enum([
    "amount",
    "movement",
    "person",
    "date",
    "bill",
    "title",
    "due_date",
    "time",
    "bill_details",
  ]),
  prompt: z.string(),
  options: z.array(z.object({ value: z.string(), label: z.string() })),
  /** The typed answer it accepts beside the options, if any. */
  input: z.enum(["text", "date", "time"]).nullable(),
});

export type Question = z.infer<typeof questionSchema>;
