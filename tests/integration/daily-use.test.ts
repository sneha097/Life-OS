import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { asUser } from "@/server/db/as-user";
import { inputs, pushSubscriptions, vaults } from "@/server/db/schema";
import type { SendPush } from "@/server/push/send";
import { deliverReminder, type Email } from "@/server/reminders/deliver";
import { queueReminders, type ReminderMessage } from "@/server/reminders/queue";
import { deleteAccount, exportData } from "@/server/services/account";
import { getAlmirah } from "@/server/services/almirah";
import type { ServiceContext } from "@/server/services/context";
import {
  listDues,
  markDone,
  reopen,
  stopRepeating,
} from "@/server/services/dues";
import { getFeed } from "@/server/services/feed";
import { submitMessage, undoInput } from "@/server/services/inbox";
import { addDevice } from "@/server/services/notifications";
import { saveVaultHeader } from "@/server/services/vault";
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
const send = (text: string) => {
  clock += 1000;
  const now = new Date(user.now.getTime() + clock);
  return submitMessage({ ...user, now }, text, null);
};
const dues = () => asUser(user.db, user.userId, (tx) => listDues(tx, user.now));

describe("repeating bills", () => {
  it("adds next month's bill when this one is paid", async () => {
    await send("Rent 12000 due on 1st every month");
    await markDone(user, (await dues())[0].id);
    expect(await dues()).toMatchObject([
      { status: "pending", dueOn: "2027-02-01", repeats: "monthly" },
      { status: "done", dueOn: "2027-01-01" },
    ]);

    // Paying by message works the same way, and the feed shows each once.
    await send("Paid rent 12000");
    expect((await dues())[0]).toMatchObject({ dueOn: "2027-03-01" });
    expect(await getFeed(user)).toHaveLength(2);
  });

  it("takes next month's bill back when this one is reopened", async () => {
    await send("Rent 12000 due on 1st every month");
    const [{ id }] = await dues();
    await markDone(user, id);
    await reopen(user, id);
    expect(await dues()).toMatchObject([
      { id, status: "pending", dueOn: "2027-01-01" },
    ]);
    await markDone(user, id);
    expect(await dues()).toHaveLength(2);
  });

  it("undoing a payment message does the same", async () => {
    await send("Rent 12000 due on 1st every month");
    await send("Paid rent");
    await undoInput(user, (await getFeed(user)).at(-1)!.inputId);
    expect(await dues()).toMatchObject([{ dueOn: "2027-01-01" }]);
  });

  it("stops when asked", async () => {
    await send("Rent 12000 due on 1st every month");
    const [{ id }] = await dues();
    await stopRepeating(user, id);
    await markDone(user, id);
    expect(await dues()).toMatchObject([{ status: "done" }]);
  });
});

it("gathers what matters today", async () => {
  await send("Priya's birthday is 20 December");
  await send("Electricity bill 1850 due on 20 Dec");
  await send("Wifi bill 800 due on 28 Dec");

  const onThe20th = { ...user, now: new Date("2026-12-20T04:00:00Z") };
  const { today } = await getAlmirah(onThe20th);
  expect(today.dues.map((due) => due.title)).toEqual(["Electricity bill"]);
  expect(today.notes.map((note) => note.text)).toEqual([
    "Priya's birthday is 20 December",
  ]);
  expect((await getAlmirah(user)).today).toEqual({ dues: [], notes: [] });
});

describe("notifications", () => {
  const device = (name: string) => ({ endpoint: name, p256dh: "p", auth: "a" });

  async function deliver(push: SendPush) {
    await send("Rent 12000 due on 18 Dec");
    const messages: ReminderMessage[] = [];
    await queueReminders(
      user.db,
      async (message) => void messages.push(message),
      user.now,
      user.userId,
    );
    const emails: Email[] = [];
    const run = () =>
      deliverReminder(
        user.db,
        messages[0],
        { push, email: async (email) => void emails.push(email) },
        "https://life.example",
        user.now,
      );
    return { run, emails };
  }

  it("goes to every phone, and then skips the email", async () => {
    await addDevice(user, device("one"));
    await addDevice(user, device("two"));
    const seen: string[] = [];
    const { run, emails } = await deliver(async (target, notification) => {
      seen.push(`${target.endpoint}: ${notification.title}`);
      return "sent";
    });
    expect(await run()).toBe("sent");
    expect(seen.sort()).toEqual(["one: Rent, ₹12,000", "two: Rent, ₹12,000"]);
    expect(emails).toEqual([]);
  });

  it("forgets a phone that's gone, and emails instead", async () => {
    await addDevice(user, device("old phone"));
    const { run, emails } = await deliver(async () => "gone");
    expect(await run()).toBe("sent");
    expect(emails).toHaveLength(1);
    const left = await asUser(user.db, user.userId, (tx) =>
      tx.$count(pushSubscriptions),
    );
    expect(left).toBe(0);
  });

  it("tries again later when the push service is down", async () => {
    await addDevice(user, device("one"));
    let isDown = true;
    const { run } = await deliver(async () => {
      if (isDown) throw new Error("down");
      return "sent";
    });
    await expect(run()).rejects.toThrow("Push failed");
    isDown = false;
    expect(await run()).toBe("sent");
  });

  it("moves a shared phone to whoever signed in last", async () => {
    const other = await testDb.createUser();
    await addDevice(user, device("family tablet"));
    await addDevice(other, device("family tablet"));
    const count = (owner: ServiceContext) =>
      asUser(owner.db, owner.userId, (tx) => tx.$count(pushSubscriptions));
    expect([await count(user), await count(other)]).toEqual([0, 1]);
  });
});

it("exports what was saved, and deletes only this account", async () => {
  const other = await testDb.createUser();
  await submitMessage(other, "Lent Amit 100", null);
  await send("Lent Rahul 2000");
  await send("Rent 12000 due on 1st every month");
  await markDone(user, (await dues())[0].id);
  await saveVaultHeader(user, {
    salt: "a",
    iterations: 1,
    wrappedKey: "b",
    wrapIv: "c",
  });

  const data = await exportData(user);
  expect(data.messages).toHaveLength(2);
  expect(data.people).toMatchObject([{ name: "Rahul" }]);

  await deleteAccount(user);
  expect(
    await testDb.db.select({ userId: inputs.userId }).from(inputs),
  ).not.toContainEqual({ userId: user.userId });
  expect(
    await testDb.db.select({ userId: vaults.userId }).from(vaults),
  ).not.toContainEqual({ userId: user.userId });
  expect((await exportData(other)).messages).toHaveLength(1);
});
