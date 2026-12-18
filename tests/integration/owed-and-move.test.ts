import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { asUser } from "@/server/db/as-user";
import type { ServiceContext } from "@/server/services/context";
import { listDues } from "@/server/services/dues";
import { getFeed } from "@/server/services/feed";
import { listBalances } from "@/server/services/ledger";
import {
  answerQuestion,
  moveInput,
  submitMessage,
} from "@/server/services/inbox";
import { listShelf } from "@/server/services/memories";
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
const send = (text: string) => {
  clock += 1000;
  const now = new Date(user.now.getTime() + clock);
  return submitMessage({ ...user, now }, text, null);
};
const balances = () => asUser(user.db, user.userId, (tx) => listBalances(tx));
const lastInput = async () => (await getFeed(user)).at(-1)!;

describe("money owed but not moved", () => {
  it("counts in the balance, and paying it back settles it", async () => {
    await send("Mummy ko 1000 dene hain");
    await send("Rahul se dedh hazaar lene hain");
    expect(await balances()).toMatchObject([
      { name: "Rahul", balancePaise: 150_000 },
      { name: "Mummy", balancePaise: -100_000 },
    ]);

    await send("Mummy ko 1000 wapas diye");
    expect(
      (await balances()).find((person) => person.name === "Mummy"),
    ).toMatchObject({ balancePaise: 0 });
  });
});

describe("moving a message", () => {
  it("turns a note into money, asking what is missing", async () => {
    await send("Gift for Neha 1200");
    const { inputId, reply } = await lastInput();
    expect(reply.type).toBe("remembered");

    await moveInput(user, inputId, "money");
    expect((await lastInput()).reply).toMatchObject({
      type: "question",
      question: { field: "movement" },
    });
    await answerQuestion(user, inputId, "expense");
    expect((await lastInput()).reply).toMatchObject({
      type: "saved",
      transaction: { kind: "expense", amountPaise: 120_000 },
    });
    expect(
      await asUser(user.db, user.userId, (tx) => listShelf(tx, user)),
    ).toHaveLength(0);
  });

  it("turns money into a note and remembers the mistake", async () => {
    await send("Lent Rahul 2000");
    const { inputId } = await lastInput();
    await moveInput(user, inputId, "shelf");

    expect(await balances()).toHaveLength(0);
    expect((await lastInput()).reply.type).toBe("remembered");
    const [row] = await asUser(user.db, user.userId, (tx) =>
      tx.query.extractions.findMany(),
    );
    expect(row.draft).toMatchObject({
      intent: "remember",
      movedFrom: "log_transaction",
    });
  });

  it("turns a note into a reminder once it has a date", async () => {
    await send("Call the plumber");
    const { inputId } = await lastInput();
    await moveInput(user, inputId, "bills");
    expect((await lastInput()).reply).toMatchObject({ type: "question" });
    await answerQuestion(user, inputId, "Call the plumber");
    const reply = (await lastInput()).reply;
    if (reply.type === "question") {
      await answerQuestion(user, inputId, "2026-12-20");
    }
    const due = await asUser(user.db, user.userId, (tx) =>
      listDues(tx, user.now),
    );
    expect(due).toMatchObject([{ title: "Call the plumber", kind: "task" }]);
  });
});
