import { findDatePhrase } from "@/core/dates";

const QUESTION_START =
  /^(?:where|what|when|which|who|whose|whom|how|did|do|does|is|are|was|were|can|find|search|show|kya|kab|kahan|kaha|kaun|kis|kitn[aei]|kaise)(?:['’]?s)?(?!\p{L})/iu;
const QUESTION_INSIDE =
  /(?<!\p{L})(?:kahan|kab|kaun ?s[aei]|kitn[aei]|kya (?:hai|tha|thi))(?!\p{L})/iu;

/** "PNR for 20 Dec" asks for something. "PNR 4521890765" tells us something. */
const LOOKUP =
  /^(?:my |the )?(?:[\p{L}'’]+ )?(?:pnr|ticket|number|password|pin|code|address|size|birthday|bday)(?: (?:for|of) .+)?$/iu;

export function isQuestion(text: string): boolean {
  const trimmed = text.trim();
  return (
    trimmed.endsWith("?") ||
    QUESTION_START.test(trimmed) ||
    QUESTION_INSIDE.test(trimmed) ||
    (LOOKUP.test(trimmed) && !hasValue(trimmed))
  );
}

/** A number that isn't part of a date is the thing itself. */
function hasValue(text: string): boolean {
  const date = findDatePhrase(text);
  return /\d/.test(date ? text.replace(date.text, "") : text);
}
