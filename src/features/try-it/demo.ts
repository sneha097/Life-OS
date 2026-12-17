import {
  dateInTimeZone,
  DEFAULT_TIME_ZONE,
  formatDate,
  type IsoDate,
} from "@/core/dates";
import { readWithoutAi } from "@/core/extraction/extract";
import { type Place, readMessage } from "@/core/memory/place";
import { type Memory, recall } from "@/core/memory/recall";
import { formatPaise } from "@/core/money";
import { MOVEMENTS, needsPerson } from "@/core/movements";
import { toDisplayName } from "@/core/resolution/match-person";
import { resolveTransaction } from "@/core/resolution/resolve";
import { resolveDue } from "@/core/resolution/resolve-due";

export interface Demo {
  today: IsoDate | null;
  tried: string[];
  /** Newest first. */
  notes: Memory[];
  bills: { title: string; dueOn: IsoDate }[];
  balances: { name: string; balancePaise: number }[];
  spentPaise: number;
  hasSecret: boolean;
}

export const EMPTY_DEMO: Demo = {
  today: null,
  tried: [],
  notes: [],
  bills: [],
  balances: [],
  spentPaise: 0,
  hasSecret: false,
};

export interface DemoResult {
  demo: Demo;
  place: Place | null;
  /** What to show on screen. Secrets are hidden even here. */
  shownWords: string;
  answer: string;
}

/** A small version of the server, for trying LIFE OS without an account. */
export function answerLocally(
  before: Demo,
  words: string,
  now: Date,
): DemoResult {
  const today = dateInTimeZone(now, DEFAULT_TIME_ZONE);
  const demo: Demo = { ...before, today, tried: [...before.tried, words] };
  const reply = (
    answer: string,
    place: Place | null = null,
    changes: Partial<Demo> = {},
    shownWords = words,
  ): DemoResult => ({
    demo: { ...demo, ...changes },
    place,
    shownWords,
    answer,
  });

  switch (readMessage(words, now).sensitivity) {
    case "never":
      return reply(
        "I don't keep card numbers, OTPs or payment PINs. It's too risky.",
        null,
        {},
        "••••••",
      );
    case "secret":
      return reply(
        "Spotted a secret. With an account, this is encrypted with your own key before it leaves your device.",
        "locker",
        { hasSecret: true },
        "A secret",
      );
    case "diary":
      return reply(
        "That's one for the diary. With an account, only you can read it.",
        "diary",
      );
    case "find":
      return reply("That would be in your locker, behind your own key.");
  }

  const draft = readWithoutAi(words);
  const context = {
    people: [],
    openBills: [],
    receivedAt: now,
    timeZone: DEFAULT_TIME_ZONE,
  };

  switch (draft.intent) {
    case "log_transaction": {
      const result = resolveTransaction(draft, context);
      if (result.status === "ask") return reply(result.question.prompt);
      const { movement, amountPaise } = result.transaction;
      if (!needsPerson(movement) || !draft.personName) {
        const spent = movement === "expense" ? amountPaise : 0;
        return reply(`Noted, ${formatPaise(amountPaise)}.`, "money", {
          spentPaise: demo.spentPaise + spent,
        });
      }
      const name = toDisplayName(draft.personName);
      const sign = MOVEMENTS[movement].direction === "out" ? 1 : -1;
      const old = demo.balances.find((person) => person.name === name);
      const balancePaise = (old?.balancePaise ?? 0) + sign * amountPaise;
      return reply(
        balancePaise === 0
          ? `You and ${name} are settled.`
          : `${name}'s page now says ${formatPaise(Math.abs(balancePaise))} ${balancePaise > 0 ? "to come back to you" : "to give back"}.`,
        "money",
        {
          balances: [
            { name, balancePaise },
            ...demo.balances.filter((person) => person !== old),
          ].filter((person) => person.balancePaise !== 0),
        },
      );
    }
    case "add_due": {
      const result = resolveDue(draft, context);
      if (result.status === "ask") return reply(result.question.prompt);
      const { title, dueOn } = result.due;
      return reply(`I'll remind you before ${formatDate(dueOn)}.`, "bills", {
        bills: [...demo.bills, { title, dueOn }].sort((a, b) =>
          a.dueOn.localeCompare(b.dueOn),
        ),
      });
    }
    case "remember": {
      const text = draft.purpose ?? words;
      const note = { id: String(demo.tried.length), text, savedOn: today };
      return reply("It's on the shelf. Ask for it any time.", "shelf", {
        notes: [note, ...demo.notes],
      });
    }
    case "recall": {
      const [found] = recall(words, demo.notes.toReversed(), today);
      return reply(found?.text ?? "You haven't told me that yet.");
    }
    case "whats_due":
      return reply(
        demo.bills
          .map((bill) => `${bill.title}, ${formatDate(bill.dueOn)}`)
          .join("; ") || "Nothing is due.",
      );
    case "who_owes":
    case "person_history":
      return reply(
        demo.balances
          .map(
            ({ name, balancePaise }) =>
              `${name}: ${formatPaise(Math.abs(balancePaise))} ${balancePaise > 0 ? "to come back to you" : "to give back"}`,
          )
          .join("; ") || "Everyone is settled.",
      );
    default:
      return reply("One amount at a time, please.");
  }
}
