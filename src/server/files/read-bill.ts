import "server-only";

import {
  type BillDetails,
  parseBillDate,
  readBillText,
} from "@/core/bills/read-bill-text";
import type { IsoDate } from "@/core/dates";
import { quotedFrom } from "@/core/extraction/ground";
import { parseAmount } from "@/core/money";
import type { AiBillReader } from "@/server/ai/read-bill-with-ai";
import { extractPdfText } from "./pdf-text";
import type { FileType } from "./storage";

const NOTHING: BillDetails = { title: null, amountPaise: null, dueOn: null };

/**
 * Reads a bill as cheaply as possible: a PDF's own text first, and the AI
 * model only for photos, scans and anything the rules missed. Whatever stays
 * unread is left blank for the user to fill in.
 */
export async function readBill(
  bytes: Uint8Array,
  type: FileType,
  today: IsoDate,
  askAi: AiBillReader | null,
): Promise<BillDetails> {
  const text = type === "application/pdf" ? await extractPdfText(bytes) : null;
  const byRules = text ? readBillText(text, today) : NOTHING;
  const isComplete = Object.values(byRules).every((value) => value !== null);
  if (isComplete || !askAi) return byRules;

  try {
    const answer = await askAi(bytes, type);
    // Amounts and dates must appear in the bill's text, or they don't count.
    const source = text ?? answer.transcript;
    const amount = quotedFrom(source, answer.totalText);
    const date = quotedFrom(source, answer.dueDateText);
    return {
      title: byRules.title ?? (answer.title?.trim().slice(0, 60) || null),
      amountPaise: byRules.amountPaise ?? (amount ? parseAmount(amount) : null),
      dueOn: byRules.dueOn ?? (date ? parseBillDate(date, today) : null),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown error";
    console.error(`AI bill reading failed: ${reason}`);
    return byRules;
  }
}
