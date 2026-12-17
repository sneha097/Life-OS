import type { Extraction } from "./schema";

/**
 * Drops anything the AI "quoted" that isn't in the message. A made-up amount
 * becomes a missing amount, and a missing amount becomes a question.
 */
export function groundInMessage(
  extraction: Extraction,
  message: string,
): Extraction {
  const keepIfQuoted = (value: string | null) => quotedFrom(message, value);

  return {
    ...extraction,
    amountText: keepIfQuoted(extraction.amountText),
    personName: keepIfQuoted(extraction.personName),
    dateText: keepIfQuoted(extraction.dateText),
    timeText: keepIfQuoted(extraction.timeText),
  };
}

/** Returns the value only if it really appears in the source text. */
export function quotedFrom(source: string, value: string | null) {
  if (!value || !normalise(value)) return null;
  return containsWhole(normalise(source), normalise(value))
    ? value.trim()
    : null;
}

function normalise(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

/** "50" is not a quote from "paid 500". */
function containsWhole(haystack: string, needle: string): boolean {
  const isWordCharacter = (character: string | undefined) =>
    character !== undefined && /[\p{L}\p{N}]/u.test(character);

  let index = haystack.indexOf(needle);
  while (index !== -1) {
    const end = index + needle.length;
    const cutsWordBefore =
      isWordCharacter(haystack[index - 1]) && isWordCharacter(needle[0]);
    const cutsWordAfter =
      isWordCharacter(haystack[end]) && isWordCharacter(needle.at(-1));
    const cutsNumberBefore =
      /[\d.,]/.test(haystack[index - 1] ?? "") && /\d/.test(needle[0]);
    const cutsNumberAfter =
      /^[.,]\d/.test(haystack.slice(end)) && /\d$/.test(needle);

    if (
      !cutsWordBefore &&
      !cutsWordAfter &&
      !cutsNumberBefore &&
      !cutsNumberAfter
    ) {
      return true;
    }
    index = haystack.indexOf(needle, index + 1);
  }
  return false;
}
