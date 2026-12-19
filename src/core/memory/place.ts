import { needsAi, readWithoutAi } from "@/core/extraction/extract";
import { type Preview, previewMessage } from "@/core/preview";
import { checkSensitivity, type Sensitivity } from "./sensitive";

/** Where things are kept in the almirah. */
export type Place = "shelf" | "locker" | "diary" | "bills" | "money";

export interface Reading {
  /** Null for questions, and for messages only the AI can place. */
  place: Place | null;
  sensitivity: Sensitivity;
  /** What will be saved, shown while the user types. */
  preview: Preview | null;
}

/** Reads a message in the browser, before anything is sent. */
export function readMessage(text: string, now: Date): Reading {
  const sensitivity = checkSensitivity(text);
  if (sensitivity) {
    const place =
      sensitivity === "secret"
        ? "locker"
        : sensitivity === "diary"
          ? "diary"
          : null;
    return { place, sensitivity, preview: null };
  }

  const preview = previewMessage(text, now);
  const nothing = { place: null, sensitivity: null, preview };
  if (needsAi(text)) return nothing;

  switch (readWithoutAi(text).intent) {
    case "log_transaction":
    case "split_bill":
      return { ...nothing, place: "money" };
    case "add_due":
      return { ...nothing, place: "bills" };
    case "remember":
      return { ...nothing, place: "shelf" };
    default:
      return nothing;
  }
}
