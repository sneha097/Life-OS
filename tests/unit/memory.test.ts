import { describe, expect, it } from "vitest";

import { needsAi } from "@/core/extraction/extract";
import { readMessage } from "@/core/memory/place";
import { findCopyable, recall } from "@/core/memory/recall";
import { checkSensitivity, splitSecret } from "@/core/memory/sensitive";

const TODAY = "2026-12-17";
const memory = (text: string, savedOn = "2026-12-10") => ({
  id: text,
  text,
  savedOn,
});

describe("finding things again", () => {
  const memories = [
    memory("Parked at B2 pillar 14"),
    memory("Parked near gate 3, Phoenix mall", TODAY),
    memory("Priya's birthday is 12 March"),
    memory("PNR 4521890765, Mathura train on 20 Dec"),
    memory("PNR:8812345678,TRN:12137,DOJ:17-12-26,PNQ-MTJ"),
    memory("my shoe size is 8"),
  ];
  const ask = (question: string) =>
    recall(question, memories, TODAY).map(({ text }) => text);

  it("puts the newest parking spot first", () => {
    expect(ask("Where did I park?")[0]).toBe(
      "Parked near gate 3, Phoenix mall",
    );
    expect(ask("gaadi kahan park ki thi")[0]).toContain("gate 3");
  });
  it("finds a PNR by its travel date", () => {
    expect(ask("PNR for today's train")).toEqual([
      "PNR:8812345678,TRN:12137,DOJ:17-12-26,PNQ-MTJ",
    ]);
    expect(ask("PNR for 20 Dec")).toEqual([
      "PNR 4521890765, Mathura train on 20 Dec",
    ]);
  });
  it("knows that bday means birthday", () => {
    expect(ask("when is Priya's bday?")).toEqual([
      "Priya's birthday is 12 March",
    ]);
  });
  it("returns nothing rather than a bad match", () => {
    expect(ask("what is my blood group")).toEqual([]);
  });
  it("offers the number worth copying", () => {
    expect(findCopyable("PNR 4521890765, train on 20 Dec")).toBe("4521890765");
    expect(findCopyable("my shoe size is 8")).toBeNull();
  });
});

describe("spotting sensitive things before they are sent", () => {
  it.each([
    ["wifi password is abc123", "secret"],
    ["Netflix password: hunter2", "secret"],
    ["my PIN is 4321", "secret"],
    ["aadhaar 1234 5678 9012", "secret"],
    ["my PAN is ABCDE1234F", "secret"],
    ["UPI pin is 1234", "never"],
    ["otp 445566", "never"],
    ["4111 1111 1111 1111", "never"],
    ["feeling low today", "diary"],
    ["aaj mood kharab hai", "diary"],
    ["I miss my nani", "diary"],
    ["what's my wifi password?", "find"],
    ["password reset meeting tomorrow", null],
    ["pincode 411057", null],
    ["PNR 4521890765", null],
    ["missed the bus", null],
    ["my passport is in the blue bag", null],
    ["Lent Rahul 2000", null],
  ])("%s is %s", (text, expected) => {
    expect(checkSensitivity(text)).toBe(expected);
  });

  it.each([
    ["wifi password is abc123", "Wifi password", "abc123"],
    ["Netflix password: hun:ter2", "Netflix password", "hun:ter2"],
    ["aadhaar 1234 5678 9012", "Aadhaar", "1234 5678 9012"],
  ])("splits %s", (text, name, secret) => {
    expect(splitSecret(text)).toEqual({ name, secret });
  });
});

describe("what the AI is allowed to see", () => {
  it.each([
    "Grabbed lunch with the team, 640 gone",
    "auto 120",
    "paid 99 chai wala",
  ])("unclear money: %s", (text) => expect(needsAi(text)).toBe(true));
  it.each([
    "Priya's birthday is 12 March",
    "my shoe size is 8",
    "PNR 4521890765",
    "locker number 14",
    "Doctor said to avoid peanuts",
    "Lent Rahul 2000",
  ])("never: %s", (text) => expect(needsAi(text)).toBe(false));
});

it.each([
  ["Parked at B2 pillar 14", "shelf"],
  ["Rent 12000 due on 1st", "bills"],
  ["Lent Rahul 2000", "money"],
  ["wifi password is abc123", "locker"],
  ["Dear diary, today was good", "diary"],
  ["where did I park?", null],
  ["PNR for 20 Dec", null],
  ["Priya's birthday", null],
  ["PNR 4521890765 for 20 Dec", "shelf"],
])("%s goes to %s", (text, place) => {
  expect(readMessage(text, new Date()).place).toBe(place);
});
