import { findDatePhrase } from "@/core/dates";
import { findAmounts } from "@/core/money";
import { MOVEMENTS } from "@/core/movements";
import { groundInMessage } from "./ground";
import { extractWithRules } from "./rules";
import { type Draft, EMPTY_EXTRACTION, type Extraction } from "./schema";

export type AiExtractor = (message: string) => Promise<Extraction>;

/** Rules first (instant and free), then the AI model for everything else. */
export async function extract(
  message: string,
  askAi: AiExtractor | null,
): Promise<Draft> {
  return (
    readWithRules(message) ??
    (askAi ? readWithAi(message, askAi) : toDraft(EMPTY_EXTRACTION, "rules"))
  );
}

/** Returns null when the rules aren't sure. */
export function readWithRules(message: string): Draft | null {
  const extraction = extractWithRules(message);
  return extraction && toDraft(extraction, "rules");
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
