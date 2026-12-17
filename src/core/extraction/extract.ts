import { findDatePhrase } from "@/core/dates";
import { findAmounts } from "@/core/money";
import { isQuestion } from "@/core/memory/is-question";
import { MOVEMENTS } from "@/core/movements";
import { groundInMessage } from "./ground";
import { extractWithRules } from "./rules";
import { type Draft, EMPTY_EXTRACTION, type Extraction } from "./schema";

export type AiExtractor = (message: string) => Promise<Extraction>;

const MONEY_WORDS = new RegExp(
  String.raw`₹|(?<!\p{L})(?:rs|inr|rupees?|rupaye|paise|paid|pay|spent|spend|cost|bought|bill|lent|lend|borrowed|owes?|returned|repaid|salary|gone|order|udh?aa?r|kharch\p{L}*|diy?[ae]|liy?[ae]|chuka\p{L}*|wapas)(?!\p{L})|दि[एया]|उधार|खर्च|वापस`,
  "iu",
);
/** "Locker number 14" is a thing to remember, not a price. */
const NOT_A_PRICE =
  /(?<!\p{L})(?:number|no|code|pin|pincode|size|gate|room|seat|flat|floor|pnr|platform|coach|berth)(?!\p{L})/iu;
const LEAD_IN =
  /^(?:please )?(?:remember|note|note down|save|yaad rakh(?:na|o)|likh lo)(?: (?:that|this|ki))?\s*[:,-]?\s+/iu;

/** Rules first (instant and free), then the AI model if it would help. */
export async function extract(
  message: string,
  askAi: AiExtractor | null,
): Promise<Draft> {
  if (!askAi || !needsAi(message)) return readWithoutAi(message);

  const draft = await readWithAi(message, askAi);
  const isUseful =
    draft.intent !== "unsupported" && draft.intent !== "future_plan";
  return isUseful ? draft : fileAway(message);
}

/**
 * Only unclear messages about money go to the AI. Everything else is private
 * and stays here: a note doesn't need a model to be kept.
 */
export function needsAi(message: string): boolean {
  if (extractWithRules(message)) return false;
  const isShortPrice =
    message.trim().split(/\s+/).length <= 3 &&
    findAmounts(message).length > 0 &&
    !NOT_A_PRICE.test(message);
  return isShortPrice || (MONEY_WORDS.test(message) && /\p{N}/u.test(message));
}

/** Nothing is ever turned away. What the rules don't know, we remember. */
export function readWithoutAi(message: string): Draft {
  const extraction = extractWithRules(message);
  return extraction ? toDraft(extraction, "rules") : fileAway(message);
}

function fileAway(message: string): Draft {
  const text = message.trim();
  const intent = isQuestion(text) ? "recall" : "remember";
  const purpose = intent === "remember" ? text.replace(LEAD_IN, "") : text;
  return toDraft({ ...EMPTY_EXTRACTION, intent, purpose }, "rules");
}

async function readWithAi(message: string, askAi: AiExtractor): Promise<Draft> {
  try {
    const grounded = groundInMessage(await askAi(message), message);
    return toDraft(checkAiExtraction(grounded, message), "ai");
  } catch (error) {
    // The message is already saved, so a model outage loses nothing. Log only
    // the error's name: the full error contains the user's private message.
    const reason = error instanceof Error ? error.name : "unknown error";
    console.error(`AI extraction failed: ${reason}`);
    return toDraft(EMPTY_EXTRACTION, "ai");
  }
}

function checkAiExtraction(extraction: Extraction, message: string) {
  if (extraction.intent === "add_due") {
    const date = findDatePhrase(message)?.text ?? null;
    return { ...extraction, dateText: extraction.dateText ?? date };
  }
  if (extraction.intent !== "log_transaction") return extraction;

  const date = findDatePhrase(message);
  const withoutDate = date
    ? `${message.slice(0, date.start)} ${message.slice(date.end)}`
    : message;
  if (findAmounts(withoutDate).length > 1) {
    return { ...EMPTY_EXTRACTION, intent: "multiple_amounts" as const };
  }

  return {
    ...extraction,
    // A date the model overlooked must not silently become "today".
    dateText: extraction.dateText ?? date?.text ?? null,
    direction: extraction.movement
      ? MOVEMENTS[extraction.movement].direction
      : extraction.direction,
  };
}

function toDraft(extraction: Extraction, source: Draft["source"]): Draft {
  return { ...extraction, source, personChoice: null, occurredOn: null };
}
