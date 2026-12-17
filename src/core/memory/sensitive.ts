import { isQuestion } from "./is-question";

/**
 * Runs in the browser before anything is sent.
 *   never     too dangerous to keep here at all, such as a card PIN
 *   secret    belongs in the locker
 *   diary     belongs in the diary
 *   find      the user is looking for something in the locker
 */
export type Sensitivity = "never" | "secret" | "diary" | "find" | null;

const word = (pattern: string) =>
  new RegExp(String.raw`(?<!\p{L})(?:${pattern})(?!\p{L})`, "iu");

const NEVER = word(
  String.raw`otp|one[- ]time password|cvv|cvc|m-?pin|(?:upi|atm|debit|credit|card|bank|gpay|phonepe|paytm)(?: card)? pin|(?:seed|recovery) phrase`,
);
const SECRET = word(
  [
    String.raw`pass ?word|passwd|pwd|pass ?code|pass ?phrase|pin(?! ?code)|recovery (?:code|key)s?|api key|secret key|security answer`,
    String.raw`(?:aa?dhaa?r|pan|passport|voter id|licen[cs]e|dl|policy|insurance|bank account|account|a\/c|uan|customer id)(?: card)?(?: (?:no|number|id))?\.?(?= ?(?:is|:|=|#|-)? ?[\p{L}-]*\d)`,
  ].join("|"),
);
/** A secret has a value: "is abc123", ": abc123" or a word with a digit. */
const HAS_VALUE = /(?:\s(?:is|are|hai|:|=|-)\s*\S|[:=]\s*\S|(?=\S*\d)\S{4,})/iu;
const ABOUT_LOCKER = word(
  String.raw`pass ?word|pass ?code|pwd|pin(?! ?code)|recovery (?:code|key)s?|aa?dhaa?r|pan (?:card|no|number)|passport(?: (?:no|number))?|policy (?:no|number)|account number`,
);
const DIARY_START = /^(?:dear diary|diary|journal)(?!\p{L})/iu;
const FEELING = new RegExp(
  String.raw`^(?:(?:i|i['’]?m|i am|aaj|today|just|am|was|been|so|really|very|bahut) )*` +
    String.raw`(?:feel|feeling|felt|happy|sad|angry|lonely|anxious|stressed|grateful|heartbroken|overwhelmed|mood|dil|udaas|khush|miss(?:ing)?)(?!\p{L}| the (?:bus|train|flight))`,
  "iu",
);

export function checkSensitivity(text: string): Sensitivity {
  const trimmed = text.trim();
  if (hasCardNumber(trimmed)) return "never";
  if (isQuestion(trimmed)) return ABOUT_LOCKER.test(trimmed) ? "find" : null;

  if (NEVER.test(trimmed) && /\d{3,}|:|\sis\s/i.test(trimmed)) return "never";
  if (SECRET.test(trimmed) && HAS_VALUE.test(trimmed)) return "secret";
  if (DIARY_START.test(trimmed) || FEELING.test(trimmed)) return "diary";
  return null;
}

/** "Netflix password is abc123" becomes a name and the secret itself. */
export function splitSecret(text: string): { name: string; secret: string } {
  const trimmed = text.trim();
  const [, name = "", secret = trimmed] =
    /^(.+?)(?:\s+(?:is|are|hai)\s+|\s*[:=]\s*|\s+-\s+)(.+)$/iu.exec(trimmed) ??
    /^(\D+?)\s+(\S*\d.*)$/u.exec(trimmed) ??
    [];

  const tidyName = name
    .replace(/^(?:remember|note|save)(?: that)?\s+/i, "")
    .replace(/^(?:the|my|mera|meri)\s+/i, "");
  return {
    name: tidyName.charAt(0).toUpperCase() + tidyName.slice(1),
    secret,
  };
}

/** Payment cards have 13 to 19 digits and a built-in check digit. */
function hasCardNumber(text: string): boolean {
  const candidates = text.match(/(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g) ?? [];
  return candidates.some((candidate) => {
    const digits = candidate.replace(/\D/g, "").split("").reverse().map(Number);
    const sum = digits.reduce((total, digit, index) => {
      if (index % 2 === 0) return total + digit;
      return total + (digit * 2 > 9 ? digit * 2 - 9 : digit * 2);
    }, 0);
    return sum % 10 === 0;
  });
}
