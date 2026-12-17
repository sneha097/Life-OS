import { type IsoDate, resolveDuePhrase } from "@/core/dates";
import { parseAmount } from "@/core/money";

/** What we could read from a bill. The user always checks it before saving. */
export interface BillDetails {
  title: string | null;
  amountPaise: number | null;
  dueOn: IsoDate | null;
}

const AMOUNT = String.raw`(?:₹|rs\.?|inr)?\s*\d[\d,]*(?:\.\d{1,2})?(?!\d|[.,/-]\d)`;
const DATE = String.raw`\d{1,2}(?:st|nd|rd|th)?[\s./-]+(?:\d{1,2}|[a-z]{3,9})[\s.,/-]+\d{2,4}|[a-z]{3,9}\s+\d{1,2},?\s+\d{4}`;
/** Up to 25 characters with no digits may sit between a label and its value. */
const GAP = String.raw`[^\d₹]{0,25}?`;

/** Best label first: "amount payable" beats a plain "total". */
const AMOUNT_LABELS = [
  String.raw`(?:total |net )?amount (?:payable|due)|net payable|total (?:due|payable)|amount to be paid`,
  String.raw`bill amount|current bill|invoice total|grand total`,
  String.raw`total`,
];
const DATE_LABELS = [
  String.raw`(?:payment )?due (?:date|on|by)|pay(?:ment)? by|pay before|last date(?: of payment)?`,
];

const KINDS: [RegExp, string][] = [
  [
    /electric|\bkwh\b|units consumed|msedcl|mahavitaran|bescom/i,
    "Electricity bill",
  ],
  [/broadband|fib(?:re|er)|wi-?fi|internet/i, "Internet bill"],
  [/postpaid|mobile (?:bill|number|no)/i, "Mobile bill"],
  [/credit card/i, "Credit card bill"],
  [/\blpg\b|natural gas|piped gas|gas bill/i, "Gas bill"],
  [/water (?:bill|charges|supply)/i, "Water bill"],
  [/maintenance|housing society/i, "Maintenance"],
  [/insurance|premium/i, "Insurance premium"],
  [/tuition|school fee|college fee/i, "Fees"],
];

/** Reads a bill's text without any AI. Unsure means null, never a guess. */
export function readBillText(text: string, today: IsoDate): BillDetails {
  const line = text.replace(/\s+/g, " ");
  return {
    title: KINDS.find(([pattern]) => pattern.test(line))?.[1] ?? null,
    amountPaise: readLabelled(line, AMOUNT_LABELS, AMOUNT, parseAmount),
    dueOn: readLabelled(line, DATE_LABELS, DATE, (value) =>
      parseBillDate(value, today),
    ),
  };
}

/** Bills print dates as 25/12/2026, 25-Dec-2026, 25.12.26 or 25 DEC 2026. */
export function parseBillDate(text: string, today: IsoDate): IsoDate | null {
  const tidy = text
    .trim()
    .replace(/(\d)(?:st|nd|rd|th)/i, "$1")
    .replace(/(\d)[./-]+(\d{1,2})[./-]+(\d{2,4})$/, "$1/$2/$3")
    .replace(/(\d)[\s./-]+([a-z]{3,9})[\s.,/-]+(\d{2,4})$/i, "$1 $2 $3")
    .replace(/([\s/])(\d{2})$/, "$120$2");
  const result = resolveDuePhrase(tidy, today);
  return result.status === "resolved" ? result.date : null;
}

/** If one label gives two different values, the bill is unclear: no answer. */
function readLabelled<T>(
  text: string,
  labels: string[],
  value: string,
  parse: (text: string) => T | null,
): T | null {
  for (const label of labels) {
    const pattern = new RegExp(
      String.raw`(?<!\p{L}|minimum |min )(?:${label})(?!\p{L})${GAP}(${value})(?!\d)`,
      "giu",
    );
    const values = new Set(
      [...text.matchAll(pattern)]
        .map((match) => parse(match[1]))
        .filter((parsed) => parsed !== null),
    );
    if (values.size === 1) return [...values][0];
    if (values.size > 1) return null;
  }
  return null;
}
