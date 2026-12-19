import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { asUser } from "@/server/db/as-user";
import type { ServiceContext } from "@/server/services/context";
import { getFeed } from "@/server/services/feed";
import { listBalances } from "@/server/services/ledger";
import { addPhotoNote, submitMessage } from "@/server/services/inbox";
import { findMemories, listShelf } from "@/server/services/memories";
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

const lastReply = async () => (await getFeed(user)).at(-1)!;
const drafts = () =>
  asUser(user.db, user.userId, (tx) => tx.query.extractions.findMany());

describe("a place chosen while writing", () => {
  it("wins over what LIFE OS would pick", async () => {
    await submitMessage(user, "Lent Rahul 2000", null, "shelf");
    expect((await lastReply()).reply.type).toBe("remembered");
    expect(
      await asUser(user.db, user.userId, (tx) => listBalances(tx)),
    ).toHaveLength(0);
  });

  it("asks for what the chosen place needs", async () => {
    await submitMessage(user, "Gift for Neha 1200", null, "money");
    expect((await lastReply()).reply).toMatchObject({
      type: "question",
      question: { field: "movement" },
    });
  });

  it("changes nothing when it agrees", async () => {
    await submitMessage(user, "Lent Rahul 2000", null, "money");
    expect((await lastReply()).reply.type).toBe("saved");
    const [row] = await drafts();
    expect(row.draft.movedFrom ?? null).toBeNull();
  });
});

describe("photos on the shelf", () => {
  const save = (caption: string) => {
    const inputId = crypto.randomUUID();
    return addPhotoNote(user, {
      inputId,
      caption,
      path: `${user.userId}/${inputId}`,
      type: "image/jpeg",
    }).then(() => inputId);
  };

  it("keeps the caption as the note, with the photo", async () => {
    const inputId = await save("Outfit idea for insta, post on Sunday");
    const [note] = await asUser(user.db, user.userId, (tx) =>
      listShelf(tx, user),
    );
    expect(note).toMatchObject({
      text: "Outfit idea for insta, post on Sunday",
      photoId: inputId,
    });
    expect(await lastReply()).toMatchObject({
      photoId: inputId,
      isFile: true,
      reply: { type: "remembered" },
    });
  });

  it("can be found by asking", async () => {
    await save("Outfit idea for insta");
    const found = await asUser(user.db, user.userId, (tx) =>
      findMemories(tx, user, "insta outfit", "2026-12-16"),
    );
    expect(found).toMatchObject([{ text: "Outfit idea for insta" }]);
  });

  it("isn't shown as a photo when it's a PDF", async () => {
    const inputId = crypto.randomUUID();
    await addPhotoNote(user, {
      inputId,
      caption: "Train ticket",
      path: `${user.userId}/${inputId}`,
      type: "application/pdf",
    });
    expect((await lastReply()).photoId).toBeNull();
  });
});
