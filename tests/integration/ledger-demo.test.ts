import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { asUser } from "@/server/db/as-user";
import type { ServiceContext } from "@/server/services/context";
import { getFeed } from "@/server/services/feed";
import {
  answerQuestion,
  submitMessage,
  undoInput,
} from "@/server/services/inbox";
import { listBalances } from "@/server/services/ledger";
import { createTestDb } from "../helpers/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let user: ServiceContext;

beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(() => testDb.close());
beforeEach(async () => {
  user = await testDb.createUser();
});

let clock = 0;
/** Sends a message and returns the reply the user would see. */
async function send(text: string) {
  clock += 1000;
  const now = new Date(user.now.getTime() + clock);
  await submitMessage({ ...user, now }, text, null);
  return (await getFeed(user)).at(-1)!;
}
const balances = () => asUser(user.db, user.userId, (tx) => listBalances(tx));

describe("the Rahul ledger", () => {
  it("separates the loan, the expense and the repayment", async () => {
    await send("Lent Rahul 2000");
    await send("Rahul ko kal 500 diye the dinner ke liye");
    await send("Got 1000 back from Rahul");
    const { reply } = await send("What's my history with Rahul?");

    expect(reply).toMatchObject({
      type: "person_history",
      ledger: { name: "Rahul", balancePaise: 100_000, expensesPaise: 50_000 },
    });
    if (reply.type !== "person_history") return;
    expect(
      reply.ledger.entries.map((entry) => [
        entry.kind,
        entry.amountPaise,
        entry.occurredOn,
        entry.sourceText,
      ]),
    ).toEqual([
      ["repay", 100_000, "2026-12-16", "Got 1000 back from Rahul"],
      ["lend", 200_000, "2026-12-16", "Lent Rahul 2000"],
      [
        "expense",
        50_000,
        "2026-12-15",
        "Rahul ko kal 500 diye the dinner ke liye",
      ],
    ]);
  });

  it("shows money the user owes as a negative balance", async () => {
    await send("Borrowed 3000 from Priya");
    await send("Returned 1000 to Priya");
    expect(await balances()).toMatchObject([
      { name: "Priya", balancePaise: -200_000 },
    ]);
  });
});

describe("asking instead of guessing", () => {
  it("asks for the amount, then the type, then saves", async () => {
    const first = await send("Paid Rahul yesterday");
    expect(first.reply).toMatchObject({ question: { field: "amount" } });
    expect(await balances()).toEqual([]);

    expect(await answerQuestion(user, first.inputId, "a lot")).toBe(false);
    expect(await answerQuestion(user, first.inputId, "750")).toBe(true);
    const second = (await getFeed(user)).at(-1)!;
    expect(second.reply).toMatchObject({ question: { field: "movement" } });

    await answerQuestion(user, first.inputId, "lend");
    expect((await getFeed(user)).at(-1)!.reply).toMatchObject({
      type: "saved",
      transaction: { amountPaise: 75_000, occurredOn: "2026-12-15" },
    });
  });

  it("asks which Rahul when there are two", async () => {
    await send("Lent Rahul Sharma 100");
    await send("Lent Rahul Verma 200");
    const { inputId, reply } = await send("Lent Rahul 300");
    if (reply.type !== "question") throw new Error("expected a question");

    const verma = reply.question.options.find(
      (option) => option.label === "Rahul Verma",
    )!;
    await answerQuestion(user, inputId, verma.value);
    expect(await balances()).toMatchObject([
      { name: "Rahul Verma", balancePaise: 50_000 },
      { name: "Rahul Sharma", balancePaise: 10_000 },
    ]);
  });

  it("learns a fuller name once the user confirms it", async () => {
    await send("Lent Rahul 100");
    const { inputId, reply } = await send("Lent Rahul Sharma 200");
    if (reply.type !== "question") throw new Error("expected a question");
    await answerQuestion(user, inputId, reply.question.options[0].value);

    expect((await send("Lent Rahul Sharma 300")).reply.type).toBe("saved");
    expect(await balances()).toMatchObject([
      { name: "Rahul", balancePaise: 60_000 },
    ]);
  });

  it("records a double-clicked answer once", async () => {
    const { inputId } = await send("Gave Rahul 500");
    await Promise.all([
      answerQuestion(user, inputId, "lend"),
      answerQuestion(user, inputId, "lend"),
    ]);
    expect(await balances()).toMatchObject([{ balancePaise: 50_000 }]);
  });
});

it("undo removes the money but keeps the message", async () => {
  const { inputId } = await send("Lent Rahul 2000");
  await undoInput(user, inputId);

  expect(await balances()).toEqual([]);
  expect((await getFeed(user)).at(-1)).toMatchObject({
    text: "Lent Rahul 2000",
    reply: { type: "undone" },
  });
});

it.each([
  ["Rahul will return 1000 on Friday", "remembered"],
  ["Rahul hasn't returned 1000", "remembered"],
  ["Paid 200 for tea and 300 for auto", "message"],
  ["What's my history with Nobody?", "message"],
])("records no money for %j", async (text, reply) => {
  expect((await send(text)).reply.type).toBe(reply);
  expect(await balances()).toEqual([]);
});
