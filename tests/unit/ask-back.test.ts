import { describe, expect, it } from "vitest";

import {
  askBackMessage,
  isUpiId,
  settleWords,
  whatsAppLink,
} from "@/core/ask-back";
import { extractWithRules } from "@/core/extraction/rules";

describe("isUpiId", () => {
  it.each(["sneha@okaxis", "sneha.singh-09@ybl", "9876543210@paytm"])(
    "accepts %s",
    (value) => expect(isUpiId(value)).toBe(true),
  );

  it.each(["sneha", "@okaxis", "sneha@", "sneha@ok axis", "a@b@c"])(
    "refuses %s",
    (value) => expect(isUpiId(value)).toBe(false),
  );
});

describe("askBackMessage", () => {
  it("names the amount and the UPI ID", () => {
    expect(askBackMessage("Rahul Sharma", 150_000, "sneha@okaxis")).toBe(
      "Hi Rahul, just a reminder about the ₹1,500 from our hisaab. You can send it to my UPI ID: sneha@okaxis Thanks!",
    );
  });

  it("works without a UPI ID", () => {
    expect(askBackMessage("Rahul", 50_000, null)).toBe(
      "Hi Rahul, just a reminder about the ₹500 from our hisaab. Thanks!",
    );
  });

  it("opens WhatsApp with the text, and no phone number", () => {
    expect(whatsAppLink("Hi & bye")).toBe("https://wa.me/?text=Hi%20%26%20bye");
  });
});

describe("settleWords", () => {
  it.each([
    ["Rahul", 150_000, "repay_received"],
    ["Rahul Sharma", 150_000, "repay_received"],
    ["Mummy", -100_000, "repay_paid"],
  ])("writes words the rules read for %s", (name, balance, movement) => {
    expect(extractWithRules(settleWords(name, balance))).toMatchObject({
      movement,
      personName: name,
    });
  });
});
