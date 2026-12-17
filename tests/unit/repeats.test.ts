import { describe, expect, it } from "vitest";

import { extractWithRules } from "@/core/extraction/rules";
import { isAbout } from "@/core/memory/recall";
import { nextDueDate } from "@/core/repeats";
import { isPushService } from "@/server/push/send";

describe("the next due date", () => {
  it.each([
    ["2026-12-01", "monthly", 1, "2027-01-01"],
    ["2027-01-31", "monthly", 31, "2027-02-28"],
    ["2027-02-28", "monthly", 31, "2027-03-31"],
    ["2028-02-29", "yearly", 29, "2029-02-28"],
  ] as const)("after %s, %s, is %s", (dueOn, repeats, day, next) => {
    expect(nextDueDate(dueOn, repeats, day)).toBe(next);
  });
});

describe("reading repeats", () => {
  it.each([
    ["Rent 12000 due on 1st every month", "Rent", "monthly"],
    ["har mahine 5 tarikh ko EMI 15000 bharna hai", "EMI", "monthly"],
    ["Monthly rent 12000 due on 1st", "Rent", "monthly"],
    ["Car insurance 9000 due on 5 Jan every year", "Car insurance", "yearly"],
    ["Electricity bill 1850 due on 25 Dec", "Electricity bill", null],
  ])("%s", (text, purpose, repeats) => {
    expect(extractWithRules(text)).toMatchObject({
      intent: "add_due",
      purpose,
      repeats,
    });
  });
  it("leaves ordinary spending alone", () => {
    expect(extractWithRules("Spent 500 on monthly groceries")).toMatchObject({
      intent: "log_transaction",
    });
  });
});

describe("notes about today", () => {
  const note = (text: string, savedOn: string) => ({ id: "1", text, savedOn });
  it("brings birthdays back every year", () => {
    const birthday = note("Priya's birthday is 12 March", "2026-12-16");
    expect(isAbout(birthday, "2027-03-12")).toBe(true);
    expect(isAbout(birthday, "2028-03-12")).toBe(true);
    expect(isAbout(birthday, "2027-03-13")).toBe(false);
  });
  it("shows a trip on its day only", () => {
    const trip = note("PNR 4521890765, train on 20 Dec", "2026-12-16");
    expect(isAbout(trip, "2026-12-20")).toBe(true);
    expect(isAbout(trip, "2027-12-20")).toBe(false);
  });
});

it("only sends notifications to real push services", () => {
  expect(isPushService("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
  expect(isPushService("https://web.push.apple.com/x")).toBe(true);
  for (const endpoint of [
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com.evil.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://169.254.169.254/latest",
    "not a url",
  ]) {
    expect(isPushService(endpoint)).toBe(false);
  }
});
