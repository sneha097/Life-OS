import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { asUser } from "@/server/db/as-user";
import { reminders, transactions } from "@/server/db/schema";
import { deliverReminder, type Email } from "@/server/reminders/deliver";
import { queueReminders, type ReminderMessage } from "@/server/reminders/queue";
import type { ServiceContext } from "@/server/services/context";
import { listDues, markDone, reopen } from "@/server/services/dues";
import { getFeed } from "@/server/services/feed";
import {
  addBillFile,
  answerQuestion,
  confirmBill,
  submitMessage,
  undoInput,
} from "@/server/services/inbox";
import { createTestDb } from "../helpers/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let user: ServiceContext;

beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(() => testDb.close());
beforeEach(async () => {
  user = await testDb.createUser(); // it's 16 December 2026
});

let clock = 0;
async function send(text: string) {
  clock += 1000;
  const now = new Date(user.now.getTime() + clock);
  await submitMessage({ ...user, now }, text, null);
  return (await getFeed(user)).at(-1)!;
}
const dues = () => asUser(user.db, user.userId, (tx) => listDues(tx, user.now));
const payments = () =>
  asUser(user.db, user.userId, (tx) => tx.select().from(transactions));

describe("paying a bill", () => {
  it("settles the saved bill instead of adding a second record", async () => {
    await send("Electricity bill 1850 due on 25 Dec");
    const { reply } = await send("Paid the electricity bill");

    expect(reply).toMatchObject({
      type: "saved",
      transaction: {
        amountPaise: 185_000,
        paidBillTitle: "Electricity bill",
      },
    });
    expect(await dues()).toMatchObject([{ status: "done" }]);
    expect(await payments()).toHaveLength(1);
  });

  it("asks which bill when two match", async () => {
    await send("Electricity bill 1850 due on 25 Dec");
    await send("Electricity bill 2100 due on 5 Jan");
    const { inputId, reply } = await send("Paid the electricity bill");
    if (reply.type !== "question") throw new Error("expected a question");
    expect(reply.question.options.map((option) => option.label)).toEqual([
      "Electricity bill, ₹1,850, due 25 Dec 2026",
      "Electricity bill, ₹2,100, due 5 Jan 2027",
      "None of these",
    ]);

    await answerQuestion(user, inputId, reply.question.options[1].value);
    expect(await dues()).toMatchObject([
      { amountPaise: 185_000, status: "pending" },
      { amountPaise: 210_000, status: "done" },
    ]);
  });

  it("uses the amount to choose between two bills", async () => {
    await send("Electricity bill 1850 due on 25 Dec");
    await send("Electricity bill 2100 due on 5 Jan");
    expect((await send("Paid electricity bill 2100")).reply.type).toBe("saved");
  });

  it("asks when the amount is different", async () => {
    await send("Rent 12000 due on 1st");
    const { inputId, reply } = await send("Paid rent 6000");
    expect(reply).toMatchObject({
      question: { prompt: "Your Rent is ₹12,000. Does ₹6,000 settle it?" },
    });
    await answerQuestion(user, inputId, "none");
    expect(await dues()).toMatchObject([{ status: "pending" }]);
    expect(await payments()).toMatchObject([{ amountPaise: 600_000 }]);
  });

  it("undo makes the bill due again", async () => {
    await send("Rent 12000 due on 1st");
    const { inputId } = await send("Paid rent");
    await undoInput(user, inputId);
    expect(await dues()).toMatchObject([{ status: "pending" }]);
    expect(await payments()).toEqual([]);
  });
});

describe("the Paid button", () => {
  it("records one payment, even when double-clicked, and can be reversed", async () => {
    await send("Rent 12000 due on 1st");
    const [{ id }] = await dues();
    await Promise.all([markDone(user, id), markDone(user, id)]);
    expect(await payments()).toHaveLength(1);

    await reopen(user, id);
    expect(await payments()).toEqual([]);
    expect(await dues()).toMatchObject([{ status: "pending" }]);
  });

  it("keeps a payment the user typed when its bill is reopened", async () => {
    await send("Rent 12000 due on 1st");
    await send("Paid rent 12000");
    const [{ id }] = await dues();
    await reopen(user, id);
    expect(await payments()).toHaveLength(1);
  });
});

it("asks for a missing amount, and accepts not knowing it yet", async () => {
  const { inputId, reply } = await send("Wifi bill due 20 Dec");
  expect(reply).toMatchObject({ question: { field: "amount" } });
  await answerQuestion(user, inputId, "unknown");
  expect(await dues()).toMatchObject([
    { title: "Wifi bill", amountPaise: null },
  ]);
});

it("saves an uploaded bill only after the user checks it", async () => {
  const inputId = crypto.randomUUID();
  await addBillFile(
    user,
    {
      inputId,
      name: "bill.pdf",
      path: `${user.userId}/${inputId}`,
      type: "application/pdf",
    },
    { title: "Electricity bill", amountPaise: 185_050, dueOn: null },
  );
  expect((await getFeed(user)).at(-1)!.reply).toEqual({
    type: "bill_details",
    details: { title: "Electricity bill", amountPaise: 185_050, dueOn: null },
  });
  expect(await dues()).toEqual([]);

  const bill = { title: "Power", amountPaise: 185_050, dueOn: "2026-12-25" };
  await Promise.all([
    confirmBill(user, inputId, bill),
    confirmBill(user, inputId, bill),
  ]);
  expect(await dues()).toMatchObject([
    { title: "Power", fileInputId: inputId },
  ]);
});

describe("reminders", () => {
  const queue = async (now: string, fail = false) => {
    const messages: ReminderMessage[] = [];
    const result = await queueReminders(
      user.db,
      async (message) => {
        if (fail) throw new Error("QStash is down");
        messages.push(message);
      },
      new Date(now),
      user.userId,
    );
    return { messages, ...result };
  };
  const deliver = async (message: ReminderMessage) => {
    const emails: Email[] = [];
    const result = await deliverReminder(
      user.db,
      message,
      { push: null, email: async (email) => void emails.push(email) },
      "https://life.example",
      new Date(),
    );
    return { result, emails };
  };

  it("waits until a reminder is close before queueing it, and queues it once", async () => {
    await send("Electricity bill 1850 due on 25 Dec"); // reminders: 22 and 25 Dec
    expect((await queue("2026-12-16T12:00:00Z")).messages).toHaveLength(1);
    expect((await queue("2026-12-17T02:30:00Z")).messages).toHaveLength(0);
    expect((await queue("2026-12-20T02:30:00Z")).messages).toHaveLength(1);
  });

  it("tries again after QStash fails", async () => {
    await send("Rent 12000 due on 18 Dec");
    expect(await queue("2026-12-16T12:00:00Z", true)).toMatchObject({
      queued: 0,
      failed: 1,
    });
    expect((await queue("2026-12-16T12:05:00Z")).queued).toBe(1);
  });

  it("sends one email, even if QStash delivers twice", async () => {
    await send("Electricity bill 1850 due on 18 Dec");
    const [message] = (await queue("2026-12-16T12:00:00Z")).messages;
    const first = await deliver(message);
    expect(first.emails).toMatchObject([
      {
        to: `${user.userId}@example.com`,
        subject: "Electricity bill, ₹1,850: 18 Dec 2026",
      },
    ]);
    expect(await deliver(message)).toEqual({ result: "skipped", emails: [] });
  });

  it("sends nothing for a bill that's already paid", async () => {
    await send("Electricity bill 1850 due on 18 Dec");
    const [message] = (await queue("2026-12-16T12:00:00Z")).messages;
    await send("Paid electricity bill");
    expect(await deliver(message)).toEqual({ result: "skipped", emails: [] });
  });

  it("keeps the reminder when the email fails", async () => {
    await send("Rent 12000 due on 18 Dec");
    const [message] = (await queue("2026-12-16T12:00:00Z")).messages;
    await expect(
      deliverReminder(
        user.db,
        message,
        {
          push: null,
          email: async () => {
            throw new Error("Resend is down");
          },
        },
        "https://life.example",
        new Date(),
      ),
    ).rejects.toThrow("Resend is down");
    expect((await deliver(message)).result).toBe("sent");
  });

  it("goes away when the bill is undone", async () => {
    const { inputId } = await send("Rent 12000 due on 18 Dec");
    await undoInput(user, inputId);
    const left = await asUser(user.db, user.userId, (tx) =>
      tx.$count(reminders),
    );
    expect(left).toBe(0);
  });
});
