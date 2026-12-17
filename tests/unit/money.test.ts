import { describe, expect, it } from "vitest";

import { findAmounts, formatPaise, parseAmount } from "@/core/money";

describe("parseAmount", () => {
  it.each([
    ["500", 50_000],
    ["₹2,000", 200_000],
    ["Rs. 1,50,000", 15_000_000],
    ["rs500", 50_000],
    ["2k", 200_000],
    ["1.5 lakh", 15_000_000],
    ["1.15", 115],
    ["500/-", 50_000],
    ["500 rupees", 50_000],
    ["paid 450.", 45_000],
  ])("reads %s as %i paise", (text, paise) => {
    expect(parseAmount(text)).toBe(paise);
  });

  it.each(["", "0", "1.234", "12th", "10:30", "5pm", "99999999999", "20%"])(
    "refuses %j",
    (text) => {
      expect(parseAmount(text)).toBeNull();
    },
  );

  it("ignores plain numbers when one has a currency sign", () => {
    expect(findAmounts("3 coffees for ₹450").map((a) => a.text)).toEqual([
      "₹450",
    ]);
  });

  it("returns null rather than choosing between two amounts", () => {
    expect(parseAmount("200 or 300")).toBeNull();
  });
});

it("formats paise the Indian way", () => {
  expect(formatPaise(15_000_000)).toBe("₹1,50,000");
  expect(formatPaise(115)).toBe("₹1.15");
});
