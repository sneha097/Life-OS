import { describe, expect, it, vi } from "vitest";

import { extract } from "@/core/extraction/extract";
import { EMPTY_EXTRACTION, type Extraction } from "@/core/extraction/schema";

const aiSays = (extraction: Partial<Extraction>) => async () => ({
  ...EMPTY_EXTRACTION,
  intent: "log_transaction" as const,
  ...extraction,
});

describe("extract", () => {
  it("doesn't call the AI when the rules are sure", async () => {
    const askAi = vi.fn();
    const draft = await extract("Lent Rahul 2000", askAi);
    expect(askAi).not.toHaveBeenCalled();
    expect(draft).toMatchObject({ source: "rules", movement: "lend" });
  });

  it("drops an amount the AI made up", async () => {
    const askAi = aiSays({ amountText: "750", movement: "expense" });
    const draft = await extract("chai and samosa with the team", askAi);
    expect(draft.amountText).toBeNull();
  });

  it("drops an amount the AI cut short", async () => {
    const askAi = aiSays({ amountText: "50", movement: "expense" });
    expect((await extract("chai 500", askAi)).amountText).toBeNull();
    expect((await extract("chai 50.75", askAi)).amountText).toBeNull();
  });

  it("drops a name that isn't in the message", async () => {
    const askAi = aiSays({ amountText: "500", personName: "Rohit" });
    const draft = await extract("500 ka udhaar wala hisaab ho gaya", askAi);
    expect(draft).toMatchObject({ amountText: "500", personName: null });
  });

  it("restores a date the AI overlooked", async () => {
    const askAi = aiSays({ amountText: "500", movement: "expense" });
    const draft = await extract("chai wala scene yesterday, 500 gone", askAi);
    expect(draft.dateText).toBe("yesterday");
  });

  it("keeps the message as a note when the AI fails", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const draft = await extract("chai wala scene, 500 gone", async () => {
      throw new Error("model is down");
    });
    expect(draft.intent).toBe("remember");
    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
  });
});
