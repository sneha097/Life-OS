import { describe, expect, it } from "vitest";

import {
  dateInTimeZone,
  findDatePhrase,
  resolveDatePhrase,
} from "@/core/dates";

const WEDNESDAY = "2026-12-16";

describe("resolveDatePhrase", () => {
  it.each([
    ["today", "2026-12-16"],
    ["kal", "2026-12-15"],
    ["parso", "2026-12-14"],
    ["3 days ago", "2026-12-13"],
    ["2 din pehle", "2026-12-14"],
    ["on Monday", "2026-12-14"],
    ["last Wednesday", "2026-12-09"],
    ["on the 12th", "2026-12-12"],
    ["28th", "2026-11-28"],
    ["12 Dec", "2026-12-12"],
    ["Dec 1st, 2025", "2025-12-01"],
    ["05/11", "2026-11-05"],
    ["05/11/2025", "2025-11-05"],
  ])("resolves %s to %s", (phrase, date) => {
    expect(resolveDatePhrase(phrase, WEDNESDAY)).toEqual({
      status: "resolved",
      date,
    });
  });

  it("asks when the weekday is today's weekday", () => {
    expect(resolveDatePhrase("Wednesday", WEDNESDAY)).toEqual({
      status: "ambiguous",
      options: ["2026-12-16", "2026-12-09"],
    });
  });

  it("asks when a date with no year would be almost a year old", () => {
    expect(resolveDatePhrase("20 Dec", WEDNESDAY).status).toBe("ambiguous");
  });

  it.each(["31 Feb", "20/12/2026", "45th"])("rejects %s", (phrase) => {
    expect(resolveDatePhrase(phrase, WEDNESDAY).status).toBe("invalid");
  });

  it("goes back a year at New Year", () => {
    expect(resolveDatePhrase("28 Dec", "2027-01-03")).toEqual({
      status: "resolved",
      date: "2026-12-28",
    });
    expect(resolveDatePhrase("yesterday", "2027-01-01")).toEqual({
      status: "resolved",
      date: "2026-12-31",
    });
  });
});

it("uses the user's date, not the server's", () => {
  // 00:30 on the 17th in India is still the 16th in UTC.
  const instant = new Date("2026-12-16T19:00:00Z");
  expect(dateInTimeZone(instant, "Asia/Kolkata")).toBe("2026-12-17");
  expect(dateInTimeZone(instant, "UTC")).toBe("2026-12-16");
});

it("doesn't find dates inside other words", () => {
  expect(findDatePhrase("Kalpana ko 500 diye")).toBeNull();
  expect(findDatePhrase("paid 500 to Maya")).toBeNull();
});
