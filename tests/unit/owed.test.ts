import { describe, expect, it } from "vitest";

import { extractWithRules } from "@/core/extraction/rules";
import { parseAmount } from "@/core/money";
import { previewMessage } from "@/core/preview";

describe("money owed but not moved yet", () => {
  it.each([
    ["mummy ko 1000 dene hain", "i_owe", "mummy", "1000"],
    ["Mummy ko 1000 bhejne hain", "i_owe", "Mummy", "1000"],
    ["Rahul ko 500 dene baaki hai", "i_owe", "Rahul", "500"],
    ["Rahul ko 2k lautane hain", "i_owe", "Rahul", "2k"],
    ["I owe Priya 300", "i_owe", "Priya", "300"],
    ["papa se 2000 lene hain", "owed_to_me", "papa", "2000"],
    ["Rahul se dedh hazaar lene hain", "owed_to_me", "Rahul", "dedh hazaar"],
    ["Priya ko mujhe 300 dene hain", "owed_to_me", "Priya", "300"],
    ["Amit owes me 2.5k", "owed_to_me", "Amit", "2.5k"],
  ])("reads %j", (message, movement, personName, amountText) => {
    expect(extractWithRules(message)).toMatchObject({
      intent: "log_transaction",
      movement,
      personName,
      amountText,
    });
  });

  it("leaves a dated one as a reminder", () => {
    expect(extractWithRules("Rahul ko kal 500 dene hain")?.intent).toBe(
      "add_due",
    );
  });

  it.each(["mummy ko 1000 nahi dene", "Rahul ko 500 dene hain?"])(
    "doesn't guess at %j",
    (message) => {
      expect(extractWithRules(message)?.movement ?? null).toBeNull();
    },
  );

  it("says plainly who owes whom", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    expect(previewMessage("mummy ko 1000 dene hain", now)?.headline).toBe(
      "You owe Mummy ₹1,000",
    );
    expect(previewMessage("papa se 2000 lene hain", now)?.headline).toBe(
      "Papa owes you ₹2,000",
    );
  });
});

describe("amounts said in Hindi", () => {
  it.each([
    ["dedh hazaar", 150_000],
    ["dhai sau rupaye", 25_000],
    ["do lakh", 20_000_000],
    ["paanch hazaar", 500_000],
  ])("reads %s as %i paise", (text, paise) => {
    expect(parseAmount(text)).toBe(paise);
  });

  it("leaves Hindi words alone without a unit", () => {
    expect(parseAmount("do log aaye")).toBeNull();
  });
});
