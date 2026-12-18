import { findDatePhrase } from "@/core/dates";
import { findAmounts } from "@/core/money";
import { findRepeat } from "@/core/repeats";
import { findTimePhrase } from "@/core/times";
import { EMPTY_EXTRACTION, type Extraction } from "./schema";

const word = (pattern: string) =>
  new RegExp(String.raw`(?<!\p{L})(?:${pattern})(?!\p{L})`, "iu");

const TO_PAY_HI = String.raw`(?:bharn[aei]|den[aei]|chukan[aei]|jama karn[aei])`;

const REMIND = word(
  String.raw`remind|remember to|don['’]?t forget|yaad dila(?:na|o|do| dena| do)`,
);
/** These only count when the message also has a date. */
const PLANNED = word(
  String.raw`due|tomorrow|(?:need|have|got) to|must|to be paid|${TO_PAY_HI} (?:hai|hain|he)`,
);
const ABOUT_MONEY = word(
  String.raw`pay|paid|due|bills?|rent|fees?|emi|premium|recharge|subscription|${TO_PAY_HI}`,
);
const ALREADY_HAPPENED =
  /^(?:i |i['’]ve )?(?:paid|cleared|spent|lent|borrowed|got|received|gave|bought)(?!\p{L})/iu;
/** "Passport expires on 12 March 2028", "Licence valid till 2030-01-04". */
const EXPIRES = word(
  String.raw`expire (?:ho(?:ga|gi|ta|ti|ne)|hai|hain)(?: wala| wali)?|expires?|expiring|expiry(?: date)?(?: is)?|valid (?:till|until|upto|up to)|renew(?:al)? (?:by|due|before)`,
);
/** Someone else's promise isn't the user's to-do. */
const THEIR_PROMISE = word(String.raw`will|lene (?:hai|hain)|dega|degi|denge`);

const LEAD_IN = new RegExp(
  "^(?:" +
    [
      String.raw`(?:please )?(?:remind me|mujhe yaad dila(?:na|o| dena)|yaad dila(?:na|o| dena))(?: (?:to|about|for|of|that))?`,
      String.raw`(?:please )?(?:remember|don['’]?t forget) to`,
      String.raw`(?:i )?(?:need|have|['’]ve got|have got|got) to`,
      String.raw`(?:i )?must`,
      String.raw`mujhe`,
      String.raw`pay(?: for| off)?`,
      String.raw`the|my|mera|meri|mere|ko|tak`,
    ].join("|") +
    ") ",
  "iu",
);
const TRAILING = new RegExp(
  " (?:" +
    [
      String.raw`(?:ki |ka )?yaad dila(?:na|o| dena)`,
      String.raw`by|before|on|at|for|of|is|to be paid|till|until|tak|ko|ka|ki|ke(?: liye)?`,
      String.raw`(?:${TO_PAY_HI}|karn[aei])(?: hai| hain| he)?`,
    ].join("|") +
    ")$",
  "iu",
);

const MAX_TITLE_WORDS = 8;

/**
 * Reads bills and reminders: "Electricity bill 1850 due on 25 Dec", "Remind me
 * to call Mom tomorrow at 5pm", "Rahul ko kal 500 dene hain".
 */
export function extractDue(text: string): Extraction | null {
  if (THEIR_PROMISE.test(text)) return null;
  if (ALREADY_HAPPENED.test(text)) return null;

  const date = findDatePhrase(text);
  const repeat = findRepeat(text);
  if (date && EXPIRES.test(text)) return readRenewal(text, date, repeat);
  const isPlanned = date && (PLANNED.test(text) || /^monthly /i.test(text));
  if (!REMIND.test(text) && !isPlanned && !repeat?.isClear) return null;

  // Take out the date, then the time, so neither is read as an amount.
  let rest = date ? cutOut(text, date) : text;
  if (repeat) rest = rest.replace(repeat.text, " ");
  const time = findTimePhrase(rest);
  if (time) rest = cutOut(rest, time);

  const isBill = ABOUT_MONEY.test(text);
  const amounts = findAmounts(rest).filter(
    // In "call 3 clients" the 3 isn't money.
    (amount) => isBill || /₹|rs|rupee|inr|\/-/i.test(amount.text),
  );
  if (amounts.length > 1) {
    return { ...EMPTY_EXTRACTION, intent: "multiple_amounts" };
  }
  const amount = amounts.at(0);
  if (amount) rest = cutOut(rest, amount);

  const title = toTitle(rest);
  if (title && title.split(" ").length > MAX_TITLE_WORDS) return null;

  return {
    ...EMPTY_EXTRACTION,
    intent: "add_due",
    dueKind: isBill || amount ? "bill" : "task",
    purpose: title,
    amountText: amount?.text ?? null,
    dateText: date?.text ?? null,
    timeText: time?.text ?? null,
    repeats: repeat?.repeats ?? null,
  };
}

/** A document with its expiry date. The amount, if any, isn't the point. */
function readRenewal(
  text: string,
  date: NonNullable<ReturnType<typeof findDatePhrase>>,
  repeat: ReturnType<typeof findRepeat>,
): Extraction | null {
  let rest = cutOut(text, date);
  if (repeat) rest = rest.replace(repeat.text, " ");
  const name = toTitle(rest.replace(new RegExp(EXPIRES.source, "giu"), " "));
  if (!name || name.split(" ").length > MAX_TITLE_WORDS) return null;
  return {
    ...EMPTY_EXTRACTION,
    intent: "add_due",
    dueKind: "renewal",
    purpose: `${name} expires`,
    dateText: date.text,
    repeats: repeat?.repeats ?? null,
  };
}

function toTitle(text: string): string | null {
  let title = text
    .replace(/(?<!\p{L})(?:(?:is|was) )?due(?: on| by)?(?!\p{L})/giu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.:!-]+|[\s,.:!-]+$/g, "");

  // Peel small words off both ends until nothing changes.
  for (let previous = ""; previous !== title;) {
    previous = title;
    title = `${title} `
      .replace(LEAD_IN, "")
      .trim()
      .replace(TRAILING, "")
      .replace(/[\s,.:-]+$/, "");
  }
  return title ? title.charAt(0).toUpperCase() + title.slice(1) : null;
}

function cutOut(text: string, part: { start: number; end: number }): string {
  return `${text.slice(0, part.start)} ${text.slice(part.end)}`;
}
