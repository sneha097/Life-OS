"use client";

import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/button";
import { sendMessage } from "./actions";
import { UserBubble } from "./user-bubble";

const MAX_LENGTH = 1000;
const EXAMPLES = [
  "Lent Rahul 2000",
  "Rahul ko kal 500 diye the dinner ke liye",
  "Got 1000 back from Rahul",
  "What's my history with Rahul?",
];

export function Composer({ showExamples }: { showExamples: boolean }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function send() {
    const message = text.trim();
    if (!message || isPending) return;

    setSending(message);
    setText("");
    setError(null);
    startTransition(async () => {
      const problem = await sendMessage(message).catch(
        () => "That didn't send. Check your connection and try again.",
      );
      if (problem) {
        setError(problem);
        setText(message); // give the words back, so nothing is retyped
      }
    });
  }

  function fillWith(example: string) {
    setText(example);
    inputRef.current?.focus();
  }

  return (
    <div className="sticky bottom-0 mt-auto bg-page pb-4">
      {isPending && (
        <div className="pb-4" role="status">
          <UserBubble text={sending} />
          <p className="mt-2 text-muted">Reading…</p>
        </div>
      )}

      {showExamples && !isPending && (
        <div className="pb-4">
          <p className="mb-2 text-muted">Try these, in order:</p>
          <ul className="flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <li key={example}>
                <Button
                  variant="secondary"
                  className="text-left"
                  onClick={() => fillWith(example)}
                >
                  {example}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p role="alert" className="pb-2 text-cloth">
          {error}
        </p>
      )}

      <form
        className="flex items-end gap-2 rounded-lg border border-rule bg-sheet p-2 focus-within:border-cloth"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <label htmlFor="message" className="sr-only">
          Message
        </label>
        <textarea
          id="message"
          ref={inputRef}
          value={text}
          rows={1}
          maxLength={MAX_LENGTH}
          placeholder="Spent 450 on groceries"
          className="field-sizing-content max-h-40 min-h-10 flex-1 resize-none px-2 py-1.5 outline-none placeholder:text-muted"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            const isEnter = event.key === "Enter" && !event.shiftKey;
            // While typing Hindi, Enter picks a word and shouldn't send.
            if (isEnter && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
        />
        <Button type="submit" disabled={isPending || !text.trim()}>
          Send
        </Button>
      </form>
    </div>
  );
}
