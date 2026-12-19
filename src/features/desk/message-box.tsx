"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/button";
import { type Place, type Reading, readMessage } from "@/core/memory/place";
import { VoiceButton } from "./voice-button";

export const MAX_LENGTH = 1000;

const PLACE_NAMES: Record<Place, string> = {
  shelf: "Shelf",
  bills: "Bills",
  money: "Money",
  locker: "Locker",
  diary: "Diary",
};

/** Lets the user decide where a message goes, before it's saved. */
export interface PlaceChoice {
  /** Null lets LIFE OS decide. */
  value: Place | null;
  options: readonly Place[];
  onChange: (place: Place | null) => void;
  /** What LIFE OS would pick, shown beside "Let LIFE OS choose". */
  guess: Place | null;
}

interface MessageBoxProps {
  text: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  isBusy?: boolean;
  /** For text filled in for the user to check, such as "Rahul paid me back". */
  autoFocus?: boolean;
  /** A photo waiting to be sent, shown above the words. */
  attachment?: React.ReactNode;
  placeholder?: string;
  placeChoice?: PlaceChoice;
}

/** Where everything starts. It says where a message will go as you type. */
export function MessageBox({
  text,
  onChange,
  onSubmit,
  isBusy = false,
  autoFocus = false,
  attachment,
  placeholder = "Write anything you want to remember…",
  placeChoice,
}: MessageBoxProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const reading = text.trim() ? readMessage(text, new Date()) : null;
  // Passwords always go to the locker, whatever is chosen.
  const isSecret = !attachment && reading?.sensitivity === "secret";
  const canSend = Boolean(attachment) || Boolean(text.trim());
  // What was already written when the user started speaking.
  const before = useRef<string | null>(null);
  const hint =
    problem ??
    (attachment
      ? null
      : placeChoice?.value && !isSecret
        ? `I'll keep this in ${PLACE_NAMES[placeChoice.value]}.`
        : reading && describe(reading));

  function heard(words: string) {
    before.current ??= text.trim();
    onChange(
      [before.current, words].filter(Boolean).join(" ").slice(0, MAX_LENGTH),
    );
  }

  return (
    <form
      className="bg-paper p-3 shadow-[0_4px_0_var(--color-brass)] outline-2 outline-transparent focus-within:outline-ink"
      onSubmit={(event) => {
        event.preventDefault();
        before.current = null;
        onSubmit();
      }}
    >
      {attachment}
      <div className="flex items-end gap-3">
        <label htmlFor="message" className="sr-only">
          What should I keep for you?
        </label>
        <textarea
          id="message"
          value={text}
          autoFocus={autoFocus}
          rows={1}
          maxLength={MAX_LENGTH}
          placeholder={placeholder}
          className="field-sizing-content max-h-52 min-h-12 min-w-0 flex-1 resize-none px-2 py-2 font-hand text-2xl leading-snug outline-none placeholder:text-muted/80"
          onChange={(event) => {
            before.current = null;
            setProblem(null);
            onChange(event.target.value);
          }}
          onKeyDown={(event) => {
            const isEnter = event.key === "Enter" && !event.shiftKey;
            // While typing Hindi, Enter picks a word and shouldn't send.
            if (isEnter && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSubmit();
            }
          }}
        />
        <VoiceButton
          onStart={() => {
            before.current = null;
            setProblem(null);
          }}
          onWords={(words) => {
            setProblem(null);
            heard(words);
          }}
          onProblem={setProblem}
        />
        <Button type="submit" disabled={isBusy || !canSend}>
          Keep it
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2">
        <p aria-live="polite" className="min-h-6 flex-1 text-muted">
          {hint}
        </p>
        {placeChoice && (
          <label className="flex items-center gap-2 text-sm text-muted">
            Keep in
            <select
              value={isSecret ? "locker" : (placeChoice.value ?? "")}
              disabled={isSecret}
              onChange={(event) =>
                placeChoice.onChange(
                  (event.target.value || null) as Place | null,
                )
              }
              className="min-h-9 cursor-pointer rounded-md border border-muted/50 bg-paper px-2 font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">
                {placeChoice.guess
                  ? `Auto (${PLACE_NAMES[placeChoice.guess]})`
                  : "Auto"}
              </option>
              {placeChoice.options.map((place) => (
                <option key={place} value={place}>
                  {PLACE_NAMES[place]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </form>
  );
}

function describe({ sensitivity, place, preview }: Reading): string | null {
  switch (sensitivity) {
    case "never":
      return "Too risky to keep here.";
    case "secret":
      return "For your locker. It won't be sent as it is.";
    case "diary":
      return "For your diary. Only you will be able to read it.";
    case "find":
      return "I'll look in your locker.";
  }
  if (preview) return [preview.headline, ...preview.details].join(", ");
  return place === "shelf" ? "I'll keep this on your shelf." : null;
}
