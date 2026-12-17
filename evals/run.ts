/**
 * Checks extraction against hand-labelled messages and fails when quality drops.
 *
 *   npm run eval          rules only: free, repeatable, runs in CI
 *   npm run eval -- --ai  rules plus the AI model: needs an API key
 */
import { readFileSync } from "node:fs";
import { z } from "zod";

import { DEFAULT_TIME_ZONE } from "@/core/dates";
import { extract } from "@/core/extraction/extract";
import { type Draft, INTENTS } from "@/core/extraction/schema";
import { parseAmount } from "@/core/money";
import { MOVEMENT_NAMES } from "@/core/movements";
import { questionSchema } from "@/core/resolution/question";
import { resolveDue } from "@/core/resolution/resolve-due";
import { resolveTransaction } from "@/core/resolution/resolve";

/** A Wednesday. Expected dates in the golden set are relative to it. */
const RECEIVED_AT = new Date("2026-12-16T12:00:00Z");
const MIN_AMOUNT_ACCURACY = 0.99;
const MIN_QUESTION_RECALL = 0.95;

const goldenSchema = z.array(
  z.object({
    message: z.string(),
    language: z.enum(["en", "hi", "hinglish"]),
    /** "ai" marks messages the rules should leave alone. */
    needs: z.enum(["rules", "ai"]),
    expected: z.object({
      intent: z.enum(INTENTS),
      movement: z.enum(MOVEMENT_NAMES).nullable(),
      amountPaise: z.int().positive().nullable(),
      person: z.string().nullable(),
      date: z.iso.date().nullable(),
      asks: questionSchema.shape.field.nullable(),
    }),
  }),
);

type Actual = z.infer<typeof goldenSchema>[number]["expected"];

async function main() {
  const useAi = process.argv.includes("--ai");
  const cases = goldenSchema.parse(
    JSON.parse(readFileSync("evals/golden/transactions.json", "utf8")),
  );
  const askAi = useAi ? await loadAi() : null;

  const scores = new Map<string, { right: number; total: number }>();
  const score = (name: string, isRight: boolean) => {
    const current = scores.get(name) ?? { right: 0, total: 0 };
    current.right += isRight ? 1 : 0;
    current.total += 1;
    scores.set(name, current);
  };

  const failures: string[] = [];
  for (const { message, language, needs, expected } of cases) {
    const actual = await read(message, askAi);

    if (needs === "ai" && !useAi) {
      // The rules aren't sure, so they must not record any money.
      const isRight =
        actual.intent === "remember" || actual.intent === "recall";
      score("no money guessed", isRight);
      if (!isRight) failures.push(describe(message, "record no money", actual));
      continue;
    }

    const fields = Object.keys(expected) as (keyof Actual)[];
    for (const field of fields) {
      if (field === "asks" && expected.asks === null) continue;
      score(field, actual[field] === expected[field]);
    }
    const isRight = fields.every((field) => actual[field] === expected[field]);
    score(`whole message (${language})`, isRight);
    if (!isRight) failures.push(describe(message, expected, actual));
  }

  console.log(
    `${cases.length} messages, ${useAi ? "rules + AI" : "rules only"}`,
  );
  console.table(
    Object.fromEntries(
      [...scores].map(([name, { right, total }]) => [
        name,
        { right, total, accuracy: `${((100 * right) / total).toFixed(1)}%` },
      ]),
    ),
  );
  for (const failure of failures) console.log(failure);

  const rate = (name: string) => {
    const { right, total } = scores.get(name) ?? { right: 0, total: 1 };
    return right / total;
  };
  const silence = useAi ? 1 : rate("no money guessed");
  const passed =
    rate("amountPaise") >= MIN_AMOUNT_ACCURACY &&
    rate("asks") >= MIN_QUESTION_RECALL &&
    silence === 1;

  console.log(passed ? "PASSED" : "FAILED: below the required accuracy");
  process.exitCode = passed ? 0 : 1;
}

async function read(
  message: string,
  askAi: Parameters<typeof extract>[1],
): Promise<Actual> {
  const draft = await extract(message, askAi);
  if (draft.intent === "add_due") return readDue(draft);
  const isTransaction = draft.intent === "log_transaction";
  const context = {
    people: [],
    openBills: [],
    receivedAt: RECEIVED_AT,
    timeZone: DEFAULT_TIME_ZONE,
  };

  const asks = isTransaction ? resolveTransaction(draft, context) : null;
  // Fill any gaps, so the date can be checked even when something else is missing.
  const filled = resolveTransaction(
    {
      ...draft,
      amountText: "1",
      movement: draft.movement ?? "expense",
      personName: draft.personName ?? "Someone",
    },
    context,
  );

  return {
    intent: draft.intent,
    movement: draft.movement,
    amountPaise: draft.amountText ? parseAmount(draft.amountText) : null,
    person: draft.personName,
    date:
      isTransaction && filled.status === "ready"
        ? filled.transaction.occurredOn
        : null,
    asks: asks?.status === "ask" ? asks.question.field : null,
  };
}

/** For a bill or reminder, "person" holds its title. */
function readDue(draft: Draft): Actual {
  const context = { receivedAt: RECEIVED_AT, timeZone: DEFAULT_TIME_ZONE };
  const asks = resolveDue(draft, context);
  const filled = resolveDue(
    { ...draft, purpose: "Something", dueKind: "task", timeText: null },
    context,
  );
  return {
    intent: draft.intent,
    movement: null,
    amountPaise: draft.amountText ? parseAmount(draft.amountText) : null,
    person: draft.purpose,
    date: filled.status === "ready" ? filled.due.dueOn : null,
    asks: asks.status === "ask" ? asks.question.field : null,
  };
}

async function loadAi() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Use the variables that are already set.
  }
  const { getAiExtractor } = await import("@/server/ai/extract-with-ai");
  const askAi = getAiExtractor();
  if (!askAi) throw new Error("Set GOOGLE_GENERATIVE_AI_API_KEY to use --ai");
  return askAi;
}

function describe(message: string, expected: unknown, actual: Actual): string {
  return [
    `\n✗ ${message}`,
    `  expected ${JSON.stringify(expected)}`,
    `  actual   ${JSON.stringify(actual)}`,
  ].join("\n");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
