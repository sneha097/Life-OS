import { describe, expect, it } from "vitest";

import { extractWithRules } from "@/core/extraction/rules";
import { fuseRankings, groundAnswer } from "@/core/memory/ask";
import { describeMorning } from "@/core/morning";
import { reminderTimes } from "@/core/reminders";

describe("fuseRankings", () => {
  it("puts notes found both ways first", () => {
    expect(fuseRankings(["a", "b"], ["c", "b"], 3)).toEqual(["b", "a", "c"]);
  });

  it("keeps word matches ahead on a tie", () => {
    expect(fuseRankings(["word"], ["meaning"], 2)).toEqual(["word", "meaning"]);
  });
});

describe("groundAnswer", () => {
  const notes = [
    { id: "n1", text: "PNR 4521890765, 20 Dec", savedOn: "2026-12-01" },
  ];

  it("keeps an answer that names a note it was given", () => {
    expect(
      groundAnswer({ answer: "20 Dec", noteIds: ["n1", "n1"] }, notes),
    ).toEqual({ answer: "20 Dec", noteIds: ["n1"] });
  });

  it("drops an answer from a note it wasn't given", () => {
    expect(
      groundAnswer({ answer: "Tomorrow", noteIds: ["n9"] }, notes),
    ).toEqual({
      answer: null,
      noteIds: [],
    });
  });

  it("drops an answer with no notes behind it", () => {
    expect(
      groundAnswer({ answer: "Probably Friday", noteIds: [] }, notes).answer,
    ).toBeNull();
  });
});

describe("documents that expire", () => {
  it.each([
    [
      "Passport expires on 12 March 2028",
      "Passport expires",
      "on 12 March 2028",
    ],
    ["car insurance expiry 5 Jan", "Car insurance expires", "5 Jan"],
    [
      "Driving licence valid till 4 Aug 2031",
      "Driving licence expires",
      "4 Aug 2031",
    ],
    ["PUC 20 Feb ko expire hoga", "PUC expires", "20 Feb"],
  ])("reads %j", (message, purpose, dateText) => {
    expect(extractWithRules(message)).toMatchObject({
      intent: "add_due",
      dueKind: "renewal",
      purpose,
      dateText,
    });
  });

  it("reminds a month, a week and on the day", () => {
    const times = reminderTimes(
      { kind: "renewal", dueOn: "2027-03-12", dueTime: null },
      new Date("2026-12-16T12:00:00Z"),
      "Asia/Kolkata",
    );
    expect(times.map((time) => time.toISOString())).toEqual([
      "2027-02-10T03:30:00.000Z",
      "2027-03-05T03:30:00.000Z",
      "2027-03-12T03:30:00.000Z",
    ]);
  });
});

describe("describeMorning", () => {
  it("sends nothing on a quiet day", () => {
    expect(describeMorning([], [])).toBeNull();
  });

  it("lists a few things and counts the rest", () => {
    expect(
      describeMorning(
        [
          { title: "Electricity bill", amountPaise: 185_000, isLate: true },
          { title: "Call Mom", amountPaise: null, isLate: false },
          { title: "Rent", amountPaise: 1_200_000, isLate: false },
        ],
        ["Priya's birthday is 19 Dec"],
      ),
    ).toEqual({
      title: "Today: 4 things",
      body: "Electricity bill ₹1,850 (late), Call Mom, Rent ₹12,000 and 1 more",
    });
  });
});
