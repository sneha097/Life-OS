import {
  addDays,
  dateInTimeZone,
  formatDate,
  type IsoDate,
  resolveDatePhrase,
  resolveDuePhrase,
} from "@/core/dates";
import type { Draft } from "@/core/extraction/schema";
import { findMatchingBills, type OpenBill } from "@/core/bills/match-bill";
import { findAmounts, formatPaise, parseAmount } from "@/core/money";
import {
  type Direction,
  type Movement,
  MOVEMENT_NAMES,
  MOVEMENTS,
  needsPerson,
} from "@/core/movements";
import { resolveTimePhrase } from "@/core/times";
import { matchPerson, type Person, toDisplayName } from "./match-person";
import type { Question } from "./question";

export interface ResolveContext {
  people: Person[];
  receivedAt: Date;
  timeZone: string;
  /** Unpaid bills that a payment might settle. */
  openBills: OpenBill[];
}

/** Who a record is about: someone we know, or someone to add. */
export type PersonRef =
  | { type: "existing"; id: string; newAlias: string | null }
  | { type: "create"; displayName: string };

export interface ResolvedTransaction {
  movement: Movement;
  amountPaise: number;
  person: PersonRef | null;
  occurredOn: IsoDate;
  purpose: string | null;
  /** The bill this payment settles. */
  paysBillId: string | null;
}

export type Asked = { status: "ask"; question: Question };
export type TransactionResolution =
  { status: "ready"; transaction: ResolvedTransaction } | Asked;

/**
 * Turns a draft into an exact transaction, or into the one question that has
 * to be answered next. It has no database or AI access, so it's easy to test.
 */
export function resolveTransaction(
  draft: Draft,
  context: ResolveContext,
): TransactionResolution {
  const bill = resolveBill(draft, context.openBills);
  if (bill && "status" in bill) return bill;

  // "Paid the electricity bill" doesn't say how much, but the bill does.
  const amountPaise = draft.amountText
    ? parseAmount(draft.amountText)
    : (bill?.amountPaise ?? null);
  if (amountPaise === null) return ask(amountQuestion(draft));
  if (!draft.movement) return ask(movementQuestion(draft));

  const person = resolvePerson(draft, draft.movement, context.people);
  if (person && "status" in person) return person;

  const date = resolveDate(draft, context);
  if (typeof date !== "string") return date;

  return {
    status: "ready",
    transaction: {
      movement: draft.movement,
      amountPaise,
      person,
      occurredOn: date,
      purpose: bill?.title ?? draft.purpose,
      paysBillId: bill?.id ?? null,
    },
  };
}

/** Finds the person a question such as "history with Rahul" is about. */
export function resolveKnownPerson(
  draft: Draft,
  people: Person[],
): { status: "found"; id: string } | { status: "unknown" } | Asked {
  if (draft.personChoice?.type === "existing") {
    return { status: "found", id: draft.personChoice.entityId };
  }
  if (!draft.personName) return ask(whoQuestion());

  const match = matchPerson(draft.personName, people);
  if (match.status === "found") return { status: "found", id: match.person.id };
  if (match.status === "unknown") return match;
  return ask(whichPersonQuestion(draft.personName, match.candidates, false));
}

/** Returns the updated draft, or null when the answer doesn't fit. */
export function applyAnswer(
  draft: Draft,
  question: Question,
  answer: string,
  today: IsoDate,
): Draft | null {
  const value = answer.trim();
  const isOption = question.options.some((option) => option.value === value);

  switch (question.field) {
    case "amount": {
      if (isOption) return { ...draft, amountUnknown: true };
      const amounts = findAmounts(value);
      return amounts.length === 1
        ? { ...draft, amountText: amounts[0].text }
        : null;
    }
    case "movement": {
      const movement = MOVEMENT_NAMES.find((name) => name === value);
      return movement && isOption
        ? { ...draft, movement, direction: MOVEMENTS[movement].direction }
        : null;
    }
    case "person": {
      if (isOption) {
        return value === NEW_PERSON
          ? { ...draft, personChoice: { type: "new" } }
          : { ...draft, personChoice: { type: "existing", entityId: value } };
      }
      const isName = /^[\p{L}][\p{L}\p{M} .'’-]{0,59}$/u.test(value);
      return question.input === "text" && isName
        ? { ...draft, personName: value }
        : null;
    }
    case "bill": {
      if (!isOption) return null;
      return value === NOT_A_BILL
        ? { ...draft, billChoice: { type: "none" } }
        : { ...draft, billChoice: { type: "existing", billId: value } };
    }
    case "date": {
      const date = resolveDatePhrase(value, today);
      return date.status === "resolved"
        ? { ...draft, occurredOn: date.date }
        : null;
    }
    case "title":
      return value && value.length <= 60 ? { ...draft, purpose: value } : null;
    case "due_date": {
      const date = resolveDuePhrase(value, today);
      return date.status === "resolved" ? { ...draft, dueOn: date.date } : null;
    }
    case "time": {
      const time = resolveTimePhrase(value);
      return time.status === "resolved"
        ? { ...draft, dueTime: time.time }
        : null;
    }
    case "bill_details":
      return null; // answered with a form, not a single value
  }
}

const NEW_PERSON = "new";
const NOT_A_BILL = "none";

/** Finds the bill a payment settles, asking whenever that isn't certain. */
function resolveBill(draft: Draft, openBills: OpenBill[]) {
  if (draft.movement !== "expense" || !draft.purpose) return null;
  const { billChoice } = draft;
  if (billChoice?.type === "none") return null;
  if (billChoice?.type === "existing") {
    return openBills.find((bill) => bill.id === billChoice.billId) ?? null;
  }

  const matches = findMatchingBills(draft.purpose, openBills);
  if (matches.length === 0) return null;

  const paid = draft.amountText ? parseAmount(draft.amountText) : null;
  const sameAmount = matches.filter((bill) => bill.amountPaise === paid);
  if (paid !== null && sameAmount.length === 1) return sameAmount[0];

  if (matches.length > 1) return ask(whichBillQuestion(matches));
  const [bill] = matches;
  if (paid === null || bill.amountPaise === null) return bill;
  return ask(differentAmountQuestion(bill, bill.amountPaise, paid));
}

function resolvePerson(
  draft: Draft,
  movement: Movement,
  people: Person[],
): PersonRef | null | Asked {
  const { personName, personChoice } = draft;

  if (personChoice?.type === "existing") {
    const isNewName =
      personName !== null &&
      matchPerson(
        personName,
        people.filter(({ id }) => id === personChoice.entityId),
      ).status !== "found";
    return {
      type: "existing",
      id: personChoice.entityId,
      newAlias: isNewName ? toDisplayName(personName) : null,
    };
  }
  if (!personName) return needsPerson(movement) ? ask(whoQuestion()) : null;
  if (personChoice?.type === "new") {
    return { type: "create", displayName: toDisplayName(personName) };
  }

  const match = matchPerson(personName, people);
  if (match.status === "found") {
    return { type: "existing", id: match.person.id, newAlias: null };
  }
  if (match.status === "unknown") {
    return { type: "create", displayName: toDisplayName(personName) };
  }
  return ask(whichPersonQuestion(personName, match.candidates, true));
}

function resolveDate(draft: Draft, context: ResolveContext): IsoDate | Asked {
  if (draft.occurredOn) return draft.occurredOn;

  const today = dateInTimeZone(context.receivedAt, context.timeZone);
  if (!draft.dateText) return today;

  const result = resolveDatePhrase(draft.dateText, today);
  if (result.status === "resolved") return result.date;

  const options = result.status === "ambiguous" ? result.options : [];
  return ask({
    field: "date",
    prompt:
      result.status === "ambiguous"
        ? `Which day did you mean by “${draft.dateText}”?`
        : `I can't use “${draft.dateText}” as a past date. When did it happen?`,
    options: options.map((date) => ({
      value: date,
      label: describeDate(date, today),
    })),
    input: "date",
  });
}

function amountQuestion(draft: Draft): Question {
  const name = draft.personName ? toDisplayName(draft.personName) : null;
  return {
    field: "amount",
    prompt: name ? `How much was it with ${name}?` : "How much was it?",
    options: [],
    input: "text",
  };
}

const MOVEMENT_OPTIONS: Record<
  Direction,
  { value: Movement; label: string }[]
> = {
  out: [
    { value: "lend", label: "A loan, I'll get it back" },
    { value: "expense", label: "An expense" },
    { value: "repay_paid", label: "I was paying them back" },
  ],
  in: [
    { value: "repay_received", label: "They were paying me back" },
    { value: "borrow", label: "I borrowed it" },
    { value: "income", label: "Income or a gift" },
  ],
};

function whichBillQuestion(bills: OpenBill[]): Question {
  return {
    field: "bill",
    prompt: "Which bill did you pay?",
    options: [
      ...bills.map((bill) => ({
        value: bill.id,
        label: [
          bill.title,
          bill.amountPaise === null ? null : formatPaise(bill.amountPaise),
          `due ${formatDate(bill.dueOn)}`,
        ]
          .filter(Boolean)
          .join(", "),
      })),
      { value: NOT_A_BILL, label: "None of these" },
    ],
    input: null,
  };
}

function differentAmountQuestion(
  bill: OpenBill,
  billed: number,
  paid: number,
): Question {
  return {
    field: "bill",
    prompt: `Your ${bill.title} is ${formatPaise(billed)}. Does ${formatPaise(paid)} settle it?`,
    options: [
      { value: bill.id, label: "Yes, it's paid" },
      { value: NOT_A_BILL, label: "No, this is separate" },
    ],
    input: null,
  };
}

function movementQuestion(draft: Draft): Question {
  return {
    field: "movement",
    prompt: "What was this money?",
    options: draft.direction
      ? MOVEMENT_OPTIONS[draft.direction]
      : [...MOVEMENT_OPTIONS.out, ...MOVEMENT_OPTIONS.in],
    input: null,
  };
}

function whoQuestion(): Question {
  return {
    field: "person",
    prompt: "Who was it with?",
    options: [],
    input: "text",
  };
}

function whichPersonQuestion(
  name: string,
  candidates: Person[],
  canAdd: boolean,
): Question {
  const displayName = toDisplayName(name);
  const options = candidates.map((person) => ({
    value: person.id,
    label: person.displayName,
  }));
  const alreadyListed = candidates.some(
    (person) => person.displayName.toLowerCase() === displayName.toLowerCase(),
  );
  // Two people can't share one name: add a surname to tell them apart.
  if (canAdd && !alreadyListed) {
    options.push({
      value: NEW_PERSON,
      label: `Someone new: ${displayName}`,
    });
  }
  return {
    field: "person",
    prompt: `Which ${displayName} do you mean?`,
    options,
    input: null,
  };
}

function describeDate(date: IsoDate, today: IsoDate): string {
  if (date === today) return `Today, ${formatDate(date)}`;
  if (date === addDays(today, -1)) return `Yesterday, ${formatDate(date)}`;
  return formatDate(date);
}

const ask = (question: Question): Asked => ({ status: "ask", question });
