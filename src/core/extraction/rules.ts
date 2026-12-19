import { findDatePhrase } from "@/core/dates";
import { findAmounts } from "@/core/money";
import { type Direction, type Movement, MOVEMENTS } from "@/core/movements";
import { extractDue } from "./due-rules";
import { EMPTY_EXTRACTION, type Extraction } from "./schema";

/**
 * Reads common English and Hinglish messages without calling an AI model.
 * It matches whole sentences only and returns null when unsure.
 */
export function extractWithRules(message: string): Extraction | null {
  const text = message.replace(/\s+/g, " ").trim();

  const question = matchQuestion(text);
  if (question) return question;
  if (text.endsWith("?") || NEGATION.test(text)) return null;

  const due = extractDue(text);
  if (due) return due;
  const owed = matchOwed(text);
  if (owed) return owed;
  const split = matchSplit(text);
  if (split) return split;
  if (FUTURE.test(text)) return null;

  // Remove the date first, so "12/12" is never read as an amount.
  const date = findDatePhrase(text);
  const withoutDate = date ? cut(text, date.start, date.end, " ") : text;

  const amounts = findAmounts(withoutDate);
  if (amounts.length > 1) {
    return { ...EMPTY_EXTRACTION, intent: "multiple_amounts" };
  }
  const amount = amounts.at(0);
  const sentence = amount
    ? cut(withoutDate, amount.start, amount.end, ` ${AMOUNT} `)
    : withoutDate;

  const match = matchTransaction(tidy(sentence), Boolean(amount));
  if (!match) return null;

  return {
    ...EMPTY_EXTRACTION,
    ...match,
    intent: "log_transaction",
    amountText: amount?.text ?? null,
    dateText: date?.text ?? null,
  };
}

/** Stands in for the amount while we match the sentence around it. */
const AMOUNT = "§";

const WORD = String.raw`[\p{L}][\p{L}.'’-]*`;
const NAME = String.raw`(?:(?:my|mere|meri) )?(?<name>${WORD}(?: ${WORD})?)`;
const PURPOSE = String.raw`(?<purpose>[^§]+?)`;
const GAVE_HI = String.raw`(?:diy?[ae]|bhej[ae]|transfer kiy?[ae])(?: th?[aei])?`;
const TOOK_HI = String.raw`liy?[ae](?: th?[aei])?`;
const LOAN_HI = String.raw`udh?aa?r`;
const BACK_HI = String.raw`(?:wapas|wapis|vapas)(?: kar)?`;
const INCOME = String.raw`(?:salary|bonus|stipend|refund|cashback|pocket money)`;
const BILL = String.raw`(?:bill|rent|fees?|emi|premium|recharge|subscription)`;

const NEGATION =
  /(?<!\p{L})(?:not|never|\p{L}+n['’]t|didnt|hasnt|havent|nahi|nahin|nhi)(?!\p{L})/iu;

const FUTURE = new RegExp(
  String.raw`(?<!\p{L})(?:tomorrow|need to|have to|has to|going to|gonna|remind|is due|` +
    String.raw`will (?:pay|give|return|lend|send|transfer|repay|get|receive)|` +
    String.raw`(?:dene|dena|deni|lene|lena|karna|karne) (?:hai|hain|he)|dunga|dungi|denge|dega|degi)(?!\p{L})`,
  "iu",
);

interface TransactionRule {
  movement: Movement | null;
  direction: Direction;
  patterns: string[];
  /** These also match with no amount, so we can ask "How much?". */
  withoutAmount?: string[];
}

/** Order matters: specific sentences come before ambiguous ones. */
const TRANSACTION_RULES: TransactionRule[] = [
  {
    movement: "repay_received",
    direction: "in",
    patterns: [
      `(?:got|received) § back from ${NAME}`,
      `got back § from ${NAME}`,
      `${NAME} (?:returned|repaid|paid back|gave back)(?: me)? §(?: to me)?`,
      `${NAME} (?:paid|gave) me back §`,
      `${NAME} (?:paid|gave) me § back`,
      `${NAME} ne(?: mujhe)? § (?:${BACK_HI} (?:diy?[ae]|kiy?[ae])|lauta(?:ye|e|ya)?(?: diy?[ae])?)`,
    ],
    withoutAmount: [`${NAME} (?:paid me back|repaid me)`],
  },
  {
    movement: "repay_paid",
    direction: "out",
    patterns: [
      `(?:returned|repaid|paid back|gave back) § to ${NAME}`,
      `(?:repaid|paid back) ${NAME} §`,
      `(?:paid|gave) ${NAME} back §`,
      `(?:paid|gave) ${NAME} § back`,
      `${NAME} ko § ${BACK_HI} (?:diy?[ae]|kiy?[ae])(?: th?[aei])?`,
    ],
    withoutAmount: [`(?:repaid|paid back) ${NAME}`, `paid ${NAME} back`],
  },
  {
    movement: "lend",
    direction: "out",
    patterns: [
      `(?:lent|loaned) ${NAME} §(?: for ${PURPOSE})?`,
      `(?:lent|loaned) § to ${NAME}(?: for ${PURPOSE})?`,
      `gave ${NAME} § (?:as a |on )?loan`,
      `gave ${NAME} a loan of §`,
      `${NAME} ko § ${LOAN_HI} ${GAVE_HI}`,
      `${NAME} ko ${LOAN_HI} § ${GAVE_HI}`,
    ],
    withoutAmount: [`(?:lent|loaned) (?:money to )?${NAME}`],
  },
  {
    movement: "borrow",
    direction: "in",
    patterns: [
      `borrowed § from ${NAME}(?: for ${PURPOSE})?`,
      `${NAME} (?:lent|loaned) me §(?: for ${PURPOSE})?`,
      `${NAME} se § ${LOAN_HI} ${TOOK_HI}`,
      `${NAME} se ${LOAN_HI} § ${TOOK_HI}`,
    ],
    withoutAmount: [`borrowed (?:money )?from ${NAME}`],
  },
  {
    movement: "income",
    direction: "in",
    patterns: [
      `(?:got|received) (?:my |a )?(?<purpose>${INCOME})(?: of)? §`,
      `(?:got|received) § (?:as |from )?(?:my )?(?<purpose>${INCOME})`,
      `(?:my )?(?<purpose>${INCOME}) (?:of )?§ (?:credited|received|aa?yi|aa?ya|mili|mila)`,
      `(?:my )?(?<purpose>${INCOME}) (?:credited|received|aa?yi|aa?ya|mili|mila) §`,
    ],
  },
  {
    movement: "expense",
    direction: "out",
    patterns: [
      `(?:paid|gave|sent) ${NAME} § for ${PURPOSE}`,
      `(?:paid|gave|sent) § to ${NAME} for ${PURPOSE}`,
      `${NAME} ko § ${GAVE_HI} ${PURPOSE} ke liye`,
      `${NAME} ko ${PURPOSE} ke liye § ${GAVE_HI}`,
      `spent § (?:on|for) ${PURPOSE}`,
      `paid § for ${PURPOSE}`,
      `paid for ${PURPOSE} §`,
      `paid (?:the |my )?(?<purpose>(?:[^§ ]+ ){0,2}${BILL})(?: of)? §`,
      `paid § (?:towards|toward) ${PURPOSE}`,
      `(?:the |my )?(?<purpose>(?:[^§ ]+ ){0,2}${BILL}) (?:ka |ki |ke )?§ (?:bhar ?diy?[ae]|bhar[ae]|de ?diy?[ae]|diy?[ae]|paid)`,
      `bought ${PURPOSE} for §`,
      `${PURPOSE} (?:pe|par|mein|me|ke liye) § (?:kharch|kharcha|spend)(?: kiy?[ae]| hu[ea]| ho gay?[ae])?`,
    ],
    withoutAmount: [
      // "Paid the electricity bill": the saved bill knows the amount.
      `(?:paid|cleared) (?:off )?(?:the |my )?(?<purpose>(?:[^§ ]+ ){0,2}${BILL})`,
      `(?:the |my )?(?<purpose>(?:[^§ ]+ ){0,2}${BILL}) (?:bhar ?diy?[ae]|de ?diy?[ae]|paid)`,
      `paid ${NAME} for ${PURPOSE}`,
    ],
  },
  {
    // "Gave Rahul 500": a loan, a repayment or an expense? Ask.
    movement: null,
    direction: "out",
    patterns: [
      `(?:paid|gave|sent|transferred) ${NAME} §`,
      `(?:paid|gave|sent|transferred) § to ${NAME}`,
      `${NAME} ko § ${GAVE_HI}`,
    ],
    withoutAmount: [`paid ${NAME}`],
  },
  {
    movement: null,
    direction: "in",
    patterns: [
      `(?:got|received) § from ${NAME}`,
      `${NAME} (?:gave|paid|sent) me §`,
      `${NAME} ne(?: mujhe)? § ${GAVE_HI}`,
      `${NAME} se § mil[ae]`,
    ],
    withoutAmount: [`${NAME} paid me`],
  },
];

/** "hai", "hain", "he", and "baaki hai" (still left). */
const STILL_HI = String.raw`(?:baa?ki )?(?:hai|hain|he|h)`;
const GIVE_LATER_HI = String.raw`(?:dene|dena|deni|bhejne|bhejna|lautane|lautana|wapas karne|wapas dene|wapas karna|return karne|transfer karne)`;
const GET_LATER_HI = String.raw`(?:lene|lena|leni|wapas lene|wapas lena|milne|milna)`;

/** Money owed right now, though none has moved: "Mummy ko 1000 dene hain". */
const OWED_RULES: TransactionRule[] = [
  {
    movement: "owed_to_me",
    direction: "out",
    patterns: [
      `${NAME} se § ${GET_LATER_HI} ${STILL_HI}`,
      `${NAME} ko (?:mujhe|muje|hume|humein) § ${GIVE_LATER_HI} ${STILL_HI}`,
      `${NAME} (?:owes|still owes) me §(?: for ${PURPOSE})?`,
      `${NAME} has to (?:pay|give|return)(?: me)? §(?: back)?`,
    ],
  },
  {
    movement: "i_owe",
    direction: "in",
    patterns: [
      `${NAME} ko § ${GIVE_LATER_HI} ${STILL_HI}`,
      `${NAME} ko § (?:ke |ka )?(?:paise )?${GIVE_LATER_HI} ${STILL_HI}`,
      `(?:i )?(?:owe|still owe) ${NAME} §(?: for ${PURPOSE})?`,
      `(?:i )?(?:owe|still owe) § to ${NAME}(?: for ${PURPOSE})?`,
    ],
  },
];

const COMPILED_OWED = OWED_RULES.map((rule) => ({
  ...rule,
  withAmount: rule.patterns.map(wholeSentence),
  withoutAmount: [],
}));

const LEDGER = String.raw`(?:history|ledger|account|balance|khata|hisaa?b)`;

const PERSON_QUESTIONS = [
  `(?:(?:what['’]?s|what is|show|show me|tell me) )?(?:my |the )?${LEDGER} (?:with|of|for) ${NAME}`,
  `how much (?:money )?does ${NAME} (?:still )?owe(?: me)?`,
  `does ${NAME} (?:still )?owe me(?: money| anything)?`,
  `how much (?:money )?do i (?:still )?owe ${NAME}`,
  `${NAME} ka ${LEDGER}(?: kya hai| dikhao| batao)?`,
  `${NAME} (?:ko|se) kitn[aei] (?:paise )?(?:lene|dene|lena|dena)(?: hai| hain)?`,
].map(wholeSentence);

const WHO_OWES_QUESTIONS = [
  `who(?: all)? (?:still )?owes? me(?: money)?(?:,? and how much)?`,
  `who do i (?:still )?owe(?: money)?(?: to)?`,
  `kis ?(?:se|ko) (?:kitn[aei] )?(?:paise )?(?:lene|dene)(?: hai| hain)?`,
].map(wholeSentence);

const DUE_QUESTIONS = [
  `(?:what|which|what all)(?: (?:bills|payments))?(?: is|['’]?s| are)? (?:due|pending|unpaid|left to pay|coming up)(?: (?:today|tomorrow|this week|this month|next|soon))?`,
  `(?:show|show me|list)?(?: ?my)? ?(?:upcoming|pending|unpaid|due) (?:bills|payments|dues)`,
  `(?:show|show me|list) (?:my )?(?:bills|dues|reminders)`,
  `what am i forgetting`,
  `what do i (?:need|have) to pay(?: (?:this week|this month))?`,
  `(?:kaun ?se|kya|kitne) (?:bills? )?(?:due|baaki|baki|pending)(?: hai| hain)?`,
].map(wholeSentence);

const COMPILED_RULES = TRANSACTION_RULES.map((rule) => ({
  ...rule,
  withAmount: rule.patterns.map(wholeSentence),
  withoutAmount: (rule.withoutAmount ?? []).map(wholeSentence),
}));

/** The person is mentioned but not named, so we need to ask who. */
const PRONOUNS = new Set(
  "him her them he she they someone somebody friend usko unko usne unse usse".split(
    " ",
  ),
);

/** If one of these lands in a name, the sentence was not what we thought. */
const NOT_A_NAME = new Set(
  (
    "i me my you it us we to for from of on in at by with and or the a an this that back off up out " +
    "maine mujhe mene ne ko se ka ki ke did does do has have is was are just already also " +
    "bill rent fee fees emi premium recharge subscription salary cash money online amount attention"
  ).split(" "),
);

function matchOwed(text: string): Extraction | null {
  if (findDatePhrase(text)) return null; // with a day, it's a reminder
  const amounts = findAmounts(text);
  if (amounts.length !== 1) return null;
  const [amount] = amounts;
  const sentence = tidy(cut(text, amount.start, amount.end, ` ${AMOUNT} `));
  const match = matchTransaction(sentence, true, COMPILED_OWED);
  return match
    ? {
        ...EMPTY_EXTRACTION,
        ...match,
        intent: "log_transaction",
        amountText: amount.text,
      }
    : null;
}

function matchTransaction(
  sentence: string,
  hasAmount: boolean,
  rules = COMPILED_RULES,
): Pick<
  Extraction,
  "movement" | "direction" | "personName" | "purpose"
> | null {
  for (const rule of rules) {
    const patterns = hasAmount ? rule.withAmount : rule.withoutAmount;
    for (const pattern of patterns) {
      const match = pattern.exec(sentence);
      if (!match) continue;

      const person = readName(match.groups?.name);
      if (person === "invalid") continue;

      return {
        movement: rule.movement,
        direction: rule.movement
          ? MOVEMENTS[rule.movement].direction
          : rule.direction,
        personName: person,
        purpose: match.groups?.purpose?.trim() ?? null,
      };
    }
  }
  return null;
}

function matchQuestion(text: string): Extraction | null {
  const question = tidy(text.replace(/\?+$/, ""));

  if (DUE_QUESTIONS.some((pattern) => pattern.test(question))) {
    return { ...EMPTY_EXTRACTION, intent: "whats_due" };
  }
  if (WHO_OWES_QUESTIONS.some((pattern) => pattern.test(question))) {
    return { ...EMPTY_EXTRACTION, intent: "who_owes" };
  }
  for (const pattern of PERSON_QUESTIONS) {
    const person = readName(pattern.exec(question)?.groups?.name);
    if (person && person !== "invalid") {
      return {
        ...EMPTY_EXTRACTION,
        intent: "person_history",
        personName: person,
      };
    }
  }
  return null;
}

const SPLIT_WORD = /\b(?:split|baant\w*|divide\w*)\b/iu;
const SPLIT_PEOPLE = [
  // "Dinner 2400 with Rahul and Priya", "split 900 cab between me and Amit"
  String.raw`^(?<before>.+?) (?:with|between) (?<names>[\p{L} ,&]+?)(?: (?:split|equally|split equally))?$`,
  // "Dinner 2400 Rahul aur Priya ke saath split"
  String.raw`^(?<before>.+?) (?<names>[\p{L} ,&]+?) (?:ke saath|ke sath)(?: (?:split|baant\w*))?$`,
].map((pattern) => new RegExp(pattern, "iu"));
/** The writer, when they name themselves among the people sharing. */
const SELF = new Set(["me", "myself", "mujhe", "main", "mai"]);
/** "Paid 500 with card and UPI" is how it was paid, not who shared it. */
const PAID_WITH =
  /\b(?:card|cash|upi|gpay|google pay|paytm|phonepe|credit|debit|wallet|netbanking|cheque|coupon|points)\b/iu;
const NAME_JOINERS = /\s*(?:,|&|\band\b|\baur\b)\s*/iu;
const SPLIT_FILLER =
  /\b(?:split|baant\w*|divide\w*|equally|spent|paid|on|for|ke|liye)\b/giu;

/**
 * An amount shared equally with others. Two or more names are clearly a
 * split; one name needs the word "split", since "paid 500 with Rahul" may not be.
 */
function matchSplit(text: string): Extraction | null {
  const amounts = findAmounts(text);
  if (amounts.length !== 1) return null;
  const [amount] = amounts;
  const sentence = tidy(cut(text, amount.start, amount.end, ` ${AMOUNT} `));

  for (const pattern of SPLIT_PEOPLE) {
    const groups = sentence.match(pattern)?.groups;
    if (!groups || groups.names.includes(AMOUNT)) continue;
    if (PAID_WITH.test(groups.names)) continue;
    const names = groups.names
      .split(NAME_JOINERS)
      .filter((name) => name && !SELF.has(name.toLowerCase()));
    const valid = names.map((name) => readName(name));
    if (valid.some((name) => name === null || name === "invalid")) continue;
    if (names.some((name) => name.split(" ").length > 2)) continue;
    if (names.length === 0) continue;
    if (names.length < 2 && !SPLIT_WORD.test(text)) continue;

    const purpose = tidy(
      groups.before.replace(AMOUNT, " ").replace(SPLIT_FILLER, " "),
    );
    return {
      ...EMPTY_EXTRACTION,
      intent: "split_bill",
      amountText: amount.text,
      purpose: purpose || null,
      splitWith: names,
    };
  }
  return null;
}

function readName(name: string | undefined): string | null | "invalid" {
  if (!name) return null;
  const words = name.toLowerCase().split(" ");
  if (words.some((word) => NOT_A_NAME.has(word))) return "invalid";
  if (words.some((word) => PRONOUNS.has(word))) return null;
  return name;
}

function wholeSentence(pattern: string): RegExp {
  const opening = String.raw`(?:(?:i|i['’]ve|i have|maine|just|also) )*`;
  return new RegExp(`^${opening}${pattern}$`, "iu");
}

function cut(text: string, start: number, end: number, replacement: string) {
  return text.slice(0, start) + replacement + text.slice(end);
}

function tidy(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/ ([,.!])/g, "$1")
    .replace(/[\s,.!]+$/, "")
    .replace(/^[\s,]+/, "");
}
