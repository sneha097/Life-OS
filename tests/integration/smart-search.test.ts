import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { AskNote, NotesAnswer } from "@/core/memory/ask";
import type { SmartSearch } from "@/server/ai/smart-search";
import { asUser } from "@/server/db/as-user";
import { noteVectors, pushSubscriptions } from "@/server/db/schema";
import type { Notification, SendPush } from "@/server/push/send";
import { sendMorningSummaries } from "@/server/reminders/morning";
import type { ServiceContext } from "@/server/services/context";
import { getFeed } from "@/server/services/feed";
import { submitMessage } from "@/server/services/inbox";
import { changeSettings, getSettings } from "@/server/services/settings";
import { askNotes, indexNotes } from "@/server/services/smart-search";
import { createTestDb } from "../helpers/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let user: ServiceContext;

beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(() => testDb.close());
beforeEach(async () => {
  user = await testDb.createUser(); // 16 December 2026
});

let clock = 0;
const send = (text: string) => {
  clock += 1000;
  return submitMessage(
    { ...user, now: new Date(user.now.getTime() + clock) },
    text,
    null,
  );
};

/** Words that mean the same thing get the same slot, like a tiny model. */
const MEANINGS: Record<string, number> = {
  train: 1,
  pnr: 1,
  journey: 1,
  park: 2,
  parked: 2,
  car: 2,
};
const toVector = (text: string) => {
  const vector = Array<number>(768).fill(0);
  vector[0] = 0.01; // never all zeros
  for (const word of text.toLowerCase().split(/\W+/)) {
    if (MEANINGS[word]) vector[MEANINGS[word]] += 1;
  }
  return vector;
};

function fakeSmartSearch(
  reply: (notes: AskNote[]) => NotesAnswer,
): SmartSearch & {
  seen: AskNote[][];
} {
  const seen: AskNote[][] = [];
  return {
    model: "fake",
    seen,
    embedNotes: async (texts) => texts.map(toVector),
    embedQuestion: async (text) => toVector(text),
    answer: async (_question, notes) => {
      seen.push(notes);
      return reply(notes);
    },
  };
}

const vectors = () =>
  asUser(user.db, user.userId, (tx) => tx.select().from(noteVectors));

describe("Smart search", () => {
  it("is off until chosen, and turning it off deletes the vectors", async () => {
    expect(await getSettings(user)).toEqual({
      smartSearch: false,
      morningSummary: true,
      upiId: null,
    });
    await changeSettings(user, { smartSearch: true });
    await send("PNR 4521890765, 20 Dec");
    expect(
      await indexNotes(
        user,
        fakeSmartSearch(() => ({ answer: null, noteIds: [] })),
      ),
    ).toBe(1);
    expect(await vectors()).toHaveLength(1);

    await changeSettings(user, { smartSearch: false });
    expect(await vectors()).toHaveLength(0);
    expect((await getSettings(user)).morningSummary).toBe(true);
  });

  it("answers by meaning, from the notes it found", async () => {
    await send("PNR 4521890765, 20 Dec");
    await send("Parked at B2 pillar 14");
    const smart = fakeSmartSearch((notes) => ({
      answer: "Your train is on 20 Dec.",
      noteIds: [notes[0].id],
    }));
    await indexNotes(user, smart);

    const { inputId } = await send("when is my train journey?");
    await askNotes(user, inputId, smart);

    expect(smart.seen[0][0].text).toBe("PNR 4521890765, 20 Dec");
    expect((await getFeed(user)).at(-1)!.reply).toMatchObject({
      type: "recalled",
      answer: "Your train is on 20 Dec.",
      memories: [{ text: "PNR 4521890765, 20 Dec" }],
    });
  });

  it("keeps quiet when the AI cites a note it wasn't given", async () => {
    await send("Parked at B2 pillar 14");
    const smart = fakeSmartSearch(() => ({
      answer: "Made up",
      noteIds: ["11111111-1111-4111-8111-111111111111"],
    }));
    await indexNotes(user, smart);
    const { inputId } = await send("where did I park the car?");
    await askNotes(user, inputId, smart);

    const reply = (await getFeed(user)).at(-1)!.reply;
    expect(reply).toMatchObject({ type: "recalled", answer: null });
  });
});

describe("settings", () => {
  it("keeps a UPI ID without touching the other choices", async () => {
    await changeSettings(user, { morningSummary: false });
    await changeSettings(user, { upiId: "sneha@okaxis" });
    expect(await getSettings(user)).toEqual({
      smartSearch: false,
      morningSummary: false,
      upiId: "sneha@okaxis",
    });
  });
});

describe("morning summary", () => {
  const phone = {
    endpoint: "https://fcm.googleapis.com/x",
    p256dh: "k",
    auth: "a",
  };
  const pushes: Notification[] = [];
  const push: SendPush = async (_target, notification) => {
    pushes.push(notification);
    return "sent";
  };
  const morning = () =>
    sendMorningSummaries(
      user.db,
      push,
      new Date("2026-12-20T02:30:00Z"),
      user.timeZone,
    );

  it("tells people with notifications what's due, and only them", async () => {
    pushes.length = 0;
    await send("Electricity bill 1850 due on 20 Dec");
    expect((await morning()).sent).toBe(0); // no phone yet

    await asUser(user.db, user.userId, (tx) =>
      tx.insert(pushSubscriptions).values({ userId: user.userId, ...phone }),
    );
    await morning();
    expect(pushes.at(-1)).toMatchObject({
      title: "Today",
      body: "Electricity bill ₹1,850",
    });

    await changeSettings(user, { morningSummary: false });
    pushes.length = 0;
    await morning();
    expect(pushes).toHaveLength(0);
  });
});
