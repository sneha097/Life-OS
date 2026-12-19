"use client";

import { useRef, useState } from "react";

import { type Place, type Reading, readMessage } from "@/core/memory/place";
import { Icon } from "@/components/icon";
import { PLACE_DETAILS, PlacePicker } from "./place-picker";
import { VoiceButton } from "./voice-button";

export const MAX_LENGTH = 1000;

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
        ? `I'll keep this in ${PLACE_DETAILS[placeChoice.value].name}.`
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
        className="field-sizing-content block max-h-52 min-h-12 w-full resize-none px-2 py-2 font-hand text-2xl leading-snug outline-none placeholder:text-muted/80"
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
      <div className="mt-1 flex items-center gap-2">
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
        <div className="ml-auto flex items-center gap-2">
          {placeChoice && (
            <PlacePicker
              value={placeChoice.value}
              options={placeChoice.options}
              guess={placeChoice.guess}
              onChange={placeChoice.onChange}
              lockedTo={isSecret ? "locker" : null}
            />
          )}
          <button
            type="submit"
            disabled={isBusy || !canSend}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-steel-dark py-1 pr-4 pl-3 font-semibold text-white shadow-[0_2px_0_var(--color-inside)] transition-colors hover:bg-inside disabled:cursor-not-allowed disabled:bg-ink/15 disabled:text-ink/50 disabled:shadow-none"
          >
            <Icon name="keep" className="size-4" />
            Keep it
          </button>
        </div>
      </div>
      <p aria-live="polite" className="min-h-6 px-2 pt-1 text-muted">
        {hint}
      </p>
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
