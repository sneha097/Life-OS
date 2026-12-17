import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";

import { asUser } from "@/server/db/as-user";
import {
  entities,
  extractions,
  inputs,
  obligations,
  pushSubscriptions,
  reminders,
  transactions,
  vaultItems,
  vaults,
} from "@/server/db/schema";
import type { ServiceContext } from "@/server/services/context";
import { getFeed } from "@/server/services/feed";
import {
  answerQuestion,
  forgetInput,
  submitMessage,
  undoInput,
} from "@/server/services/inbox";
import { addDevice } from "@/server/services/notifications";
import { saveVaultHeader, saveVaultItem } from "@/server/services/vault";
import { getPersonLedger } from "@/server/services/ledger";
import { createTestDb } from "../helpers/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let alice: ServiceContext;
let bob: ServiceContext;
let aliceInputId: string;
let alicePersonId: string;

beforeAll(async () => {
  testDb = await createTestDb();
  alice = await testDb.createUser();
  bob = await testDb.createUser();
  await submitMessage(alice, "Rent 12000 due on 1st", null);
  await submitMessage(alice, "Lent Rahul 2000", null);
  await saveVaultHeader(alice, {
    salt: "s",
    iterations: 1,
    wrappedKey: "k",
    wrapIv: "i",
  });
  await saveVaultItem(alice, {
    id: crypto.randomUUID(),
    kind: "secret",
    iv: "i",
    ciphertext: "c",
  });
  await addDevice(alice, { endpoint: "e", p256dh: "p", auth: "a" });
  aliceInputId = (await getFeed(alice)).at(-1)!.inputId;
  [{ id: alicePersonId }] = await testDb.db.select().from(entities);
});
afterAll(() => testDb.close());

it.each([
  ["inputs", inputs],
  ["extractions", extractions],
  ["entities", entities],
  ["transactions", transactions],
  ["obligations", obligations],
  ["reminders", reminders],
  ["vaults", vaults],
  ["vault items", vaultItems],
  ["push subscriptions", pushSubscriptions],
])("Bob can't see Alice's %s", async (_, table) => {
  const count = (user: ServiceContext) =>
    asUser(user.db, user.userId, (tx) => tx.$count(table));
  expect(await count(alice)).toBeGreaterThan(0);
  expect(await count(bob)).toBe(0);
});

it("Bob can't open Alice's ledger by its id", async () => {
  const ledger = await asUser(bob.db, bob.userId, (tx) =>
    getPersonLedger(tx, alicePersonId),
  );
  expect(ledger).toBeNull();
});

it("Bob can't undo, delete or answer Alice's messages", async () => {
  await undoInput(bob, aliceInputId);
  await forgetInput(bob, aliceInputId);
  await answerQuestion(bob, aliceInputId, "500");
  expect((await getFeed(alice)).at(-1)!.reply.type).toBe("saved");
});

it("Bob can't write rows in Alice's name", async () => {
  await expect(
    asUser(bob.db, bob.userId, (tx) =>
      tx.insert(inputs).values({
        userId: alice.userId,
        rawText: "forged",
        receivedAt: new Date(),
      }),
    ),
  ).rejects.toMatchObject({ cause: { code: "42501" } });
});

it("Bob can't link his own records to Alice's", async () => {
  await submitMessage(bob, "Spent 10 on tea", null);
  const bobInputId = (await getFeed(bob))[0].inputId;
  await expect(
    asUser(bob.db, bob.userId, (tx) =>
      tx.insert(transactions).values({
        userId: bob.userId,
        sourceInputId: bobInputId,
        counterpartyId: alicePersonId,
        kind: "lend",
        direction: "out",
        amountPaise: 100,
        occurredOn: "2026-12-16",
      }),
    ),
  ).rejects.toMatchObject({ cause: { code: "23503" } });
});

it("nobody can edit an original message", async () => {
  await expect(
    asUser(alice.db, alice.userId, (tx) =>
      tx
        .update(inputs)
        .set({ rawText: "changed" })
        .where(eq(inputs.id, aliceInputId)),
    ),
  ).rejects.toMatchObject({ cause: { code: "42501" } });
});

it("Bob can't open or add files in Alice's folder", async () => {
  const addFile = (user: ServiceContext, folder: string) =>
    asUser(user.db, user.userId, (tx) =>
      tx.execute(
        sql`insert into storage.objects values ('bills', ${`${folder}/bill`})`,
      ),
    );
  await addFile(alice, alice.userId);
  await expect(addFile(bob, alice.userId)).rejects.toMatchObject({
    cause: { code: "42501" },
  });
  const seenByBob = await asUser(bob.db, bob.userId, (tx) =>
    tx.execute(sql`select * from storage.objects`),
  );
  expect((seenByBob as { rows: unknown[] }).rows).toEqual([]);
});
