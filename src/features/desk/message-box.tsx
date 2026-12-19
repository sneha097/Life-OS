"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/button";
import { type Reading, readMessage } from "@/core/memory/place";
import { VoiceButton } from "./voice-button";

export const MAX_LENGTH = 1000;

interface MessageBoxProps {
  text: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  isBusy?: boolean;
  /** For text filled in for the user to check, such as "Rahul paid me back". */
  autoFocus?: boolean;
}

/** Where everything starts. It says where a message will go as you type. */
export function MessageBox({
  text,
  onChange,
  onSubmit,
  isBusy = false,
  autoFocus = false,
}: MessageBoxProps) {
  const [problem, setProblem] = useState<string | null>(null);
  // What was already written when the user started speaking.
  const before = useRef<string | null>(null);
  const hint =
    problem ?? (text.trim() ? describe(readMessage(text, new Date())) : null);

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
          placeholder="Write anything you want to remember…"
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
        <Button type="submit" disabled={isBusy || !text.trim()}>
          Keep it
        </Button>
      </div>
      <p aria-live="polite" className="min-h-6 px-2 text-muted">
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
