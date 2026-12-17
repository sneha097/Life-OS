import { describe, expect, it } from "vitest";

import { findMatchingBills } from "@/core/bills/match-bill";
import { parseBillDate, readBillText } from "@/core/bills/read-bill-text";
import { instantInTimeZone, resolveDuePhrase } from "@/core/dates";
import { previewMessage } from "@/core/preview";
import { reminderTimes } from "@/core/reminders";
import { resolveTimePhrase } from "@/core/times";

const WEDNESDAY = "2026-12-16";

describe("due dates look forward", () => {
  it.each([
    ["kal", "2026-12-17"],
    ["parso", "2026-12-18"],
    ["Friday", "2026-12-18"],
    ["1st", "2027-01-01"],
    ["25 tarikh", "2026-12-25"],
    ["25 Dec", "2026-12-25"],
    ["5 Jan", "2027-01-05"],
    ["in 3 days", "2026-12-19"],
    ["31st", "2026-12-31"],
  ])("%s is %s", (phrase, date) => {
    expect(resolveDuePhrase(phrase, WEDNESDAY)).toEqual({
      status: "resolved",
      date,
    });
  });

  it.each(["next Friday", "Wednesday", "10 Dec"])("asks about %s", (phrase) => {
    expect(resolveDuePhrase(phrase, WEDNESDAY).status).toBe("ambiguous");
  });
});

describe("clock times", () => {
  it.each([
    ["5pm", "17:00"],
    ["at 11:30 am", "11:30"],
    ["12 am", "00:00"],
    ["12pm", "12:00"],
    ["subah 8 baje", "08:00"],
    ["raat 9 baje", "21:00"],
    ["17:45", "17:45"],
  ])("%s is %s", (phrase, time) => {
    expect(resolveTimePhrase(phrase)).toEqual({ status: "resolved", time });
  });

  it("asks about 5, which could be morning or evening", () => {
    expect(resolveTimePhrase("at 5")).toEqual({
      status: "ambiguous",
      options: ["05:00", "17:00"],
    });
  });

  it("turns Indian time into the right instant", () => {
    const instant = instantInTimeZone("2026-12-17", "09:00", "Asia/Kolkata");
    expect(instant.toISOString()).toBe("2026-12-17T03:30:00.000Z");
  });
});

describe("reminder times", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  const times = (kind: "bill" | "task", dueOn: string, dueTime?: string) =>
    reminderTimes(
      { kind, dueOn, dueTime: dueTime ?? null },
      now,
      "Asia/Kolkata",
    ).map((time) => time.toISOString().slice(0, 16));

  it("reminds three days before a bill, and on the day", () => {
    expect(times("bill", "2026-12-25")).toEqual([
      "2026-12-22T03:30",
      "2026-12-25T03:30",
    ]);
  });
  it("skips times that have passed", () => {
    expect(times("bill", "2026-12-17")).toEqual(["2026-12-17T03:30"]);
    expect(times("bill", "2026-12-10")).toEqual([]);
  });
  it("uses the exact time for a task", () => {
    expect(times("task", "2026-12-17", "17:00")).toEqual(["2026-12-17T11:30"]);
  });
});

describe("matching payments to bills", () => {
  const bill = (title: string) => ({
    id: title,
    title,
    amountPaise: 100,
    dueOn: "2026-12-25",
  });
  const bills = [
    bill("MSEDCL electricity bill"),
    bill("Rent"),
    bill("Wifi bill"),
  ];
  const match = (payment: string) =>
    findMatchingBills(payment, bills).map(({ title }) => title);

  it("matches part of a name", () => {
    expect(match("the electricity bill")).toEqual(["MSEDCL electricity bill"]);
    expect(match("rent for December")).toEqual(["Rent"]);
  });
  it("matches every bill when none is named", () => {
    expect(match("the bill")).toHaveLength(3);
  });
  it("leaves ordinary spending alone", () => {
    expect(match("groceries")).toEqual([]);
  });
});

describe("reading bill text", () => {
  it.each([
    [
      "MAHAVITARAN Consumer No 170012345678 Bill Date 05-12-2026 Due Date: 25-12-2026 Units Consumed 210 Amount Payable Rs. 1,850.00 After due date Rs 1,873.00",
      ["Electricity bill", 185_000, "2026-12-25"],
    ],
    [
      "Airtel Xstream Fiber Broadband. Invoice total ₹943.82. Pay by 20 Dec 2026. Previous balance ₹0.00",
      ["Internet bill", 94_382, "2026-12-20"],
    ],
    [
      "HDFC Bank Credit Card Statement Payment Due Date 22/12/2026 Total Amount Due 12,430.50 Minimum Amount Due 620.00",
      ["Credit card bill", 1_243_050, "2026-12-22"],
    ],
    [
      "Housing Society Maintenance Grand Total: Rs 3,500/- Last date of payment 31.12.26",
      ["Maintenance", 350_000, "2026-12-31"],
    ],
    ["Total ₹500 for gas, Total ₹900 for rent", [null, null, null]],
    ["Thank you for shopping with us", [null, null, null]],
  ])("%s", (text, [title, amountPaise, dueOn]) => {
    expect(readBillText(text, WEDNESDAY)).toEqual({
      title,
      amountPaise,
      dueOn,
    });
  });

  it("refuses dates that don't exist", () => {
    expect(parseBillDate("31/02/2026", WEDNESDAY)).toBeNull();
  });
});

describe("preview while typing", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  it("shows what will be saved", () => {
    expect(previewMessage("lent rahul 2k kal", now)).toEqual({
      headline: "Lent ₹2,000",
      details: ["Rahul", "15 Dec 2026"],
    });
  });
  it("says what it will ask", () => {
    expect(previewMessage("Gave Rahul 500", now)?.details).toEqual([
      "What was this money?",
    ]);
  });
  it("stays quiet when unsure", () => {
    expect(previewMessage("feeling low tod", now)).toBeNull();
  });
});
