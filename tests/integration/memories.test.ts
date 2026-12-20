import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";

import { asUser } from "@/server/db/as-user";
import { inputs, obligations, transactions } from "@/server/db/schema";
import { getAlmirah } from "@/server/services/almirah";
import type { ServiceContext } from "@/server/services/context";
import { getFeed } from "@/server/services/feed";
import { forgetInput, submitMessage } from "@/server/services/inbox";
import {
  destroyVault,
  getVaultPage,
  saveVaultHeader,
  saveVaultItem,
} from "@/server/services/vault";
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
async function send(text: string) {
  clock += 1000;
  const now = new Date(user.now.getTime() + clock);
  await submitMessage({ ...user, now }, text, null);
  return (await getFeed(user)).at(-1)!;
}

it("remembers anything and finds it again", async () => {
  await send("Parked at B2 pillar 14");
  await send("remember that Priya's birthday is 12 March");
  const { reply } = await send("when is Priya's bday?");

  expect(reply).toMatchObject({
    type: "recalled",
    memories: [{ text: "Priya's birthday is 12 March", savedOn: "2026-12-16" }],
  });
  expect((await getAlmirah(user)).shelf.map(({ text }) => text)).toEqual([
    "Priya's birthday is 12 March",
    "Parked at B2 pillar 14",
  ]);
});

it("finds bills and money too, not only notes", async () => {
  await send("Lent Rahul 2000");
  expect((await send("kab diye the Rahul ko")).reply).toMatchObject({
    type: "recalled",
    memories: [{ text: "Lent Rahul 2000" }],
  });
});

it("treats search symbols as plain text", async () => {
  await send("Parked at B2 pillar 14");
  expect((await send("where is 100%_?")).reply.type).toBe("message");
});

it("says so when it doesn't know", async () => {
  expect((await send("what's my blood group?")).reply.type).toBe("message");
});

it("deletes a message and everything made from it", async () => {
  const { inputId } = await send("Rent 12000 due on 1st");
  await send("Paid rent");
  await forgetInput(user, inputId);

  const count = (
    table: typeof inputs | typeof obligations | typeof transactions,
  ) => asUser(user.db, user.userId, (tx) => tx.$count(table));
  expect(await count(inputs)).toBe(1);
  expect(await count(obligations)).toBe(0);
  expect(await count(transactions)).toBe(1); // the payment has its own message
});

it("won't replace a vault, which would lose what's inside", async () => {
  const header = { salt: "a", iterations: 1, wrappedKey: "b", wrapIv: "c" };
  expect(await saveVaultHeader(user, header)).toBe(true);
  expect(await saveVaultHeader(user, { ...header, salt: "z" })).toBe(false);

  const item = { id: crypto.randomUUID(), iv: "i", ciphertext: "x" };
  await saveVaultItem(user, { ...item, kind: "diary" });
  expect(await getVaultPage(user, "diary")).toMatchObject({
    header: { salt: "a" },
    items: [{ id: item.id }],
  });
  expect((await getVaultPage(user, "secret")).items).toEqual([]);

  await destroyVault(user);
  expect(await getVaultPage(user, "diary")).toEqual({
    header: null,
    hasRecovery: false,
    items: [],
  });
});
