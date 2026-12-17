"use client";

import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/button";
import { Slip } from "@/components/slip";
import { type Preview, previewMessage } from "@/core/preview";
import { sendMessage, uploadBill } from "./actions";
import { shrinkPhoto } from "./shrink-photo";

const MAX_LENGTH = 1000;
const OFFLINE = "That didn't send. Check your connection and try again.";
const EXAMPLES = [
  "Lent Rahul 2000",
  "Rahul ko kal 500 diye the dinner ke liye",
  "Electricity bill 1850 due on 25 Dec",
  "Remind me to call Mom tomorrow at 5pm",
];

interface Sending {
  words: string;
  preview: Preview | null;
}

export function Composer({ showExamples }: { showExamples: boolean }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState<Sending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const preview = text.trim() ? previewMessage(text, new Date()) : null;

  function send() {
    const message = text.trim();
    if (!message || isPending) return;

    setSending({ words: message, preview });
    setText("");
    setError(null);
    startTransition(async () => {
      const problem = await sendMessage(message).catch(() => OFFLINE);
      if (problem) {
        setError(problem);
        setText(message); // give the words back, so nothing is retyped
      }
    });
  }

  function upload(file: File | undefined) {
    if (!file || isPending) return;
    setSending({ words: file.name, preview: null });
    setError(null);
    startTransition(async () => {
      const small = await shrinkPhoto(file).catch(() => null);
      if (!small) {
        setError("I couldn't open that photo. Try a JPG, PNG or PDF.");
        return;
      }
      const formData = new FormData();
      formData.set("file", small);
      setError(await uploadBill(formData).catch(() => OFFLINE));
    });
  }

  return (
    <>
      {isPending && sending && (
        <div role="status" className="pb-5">
          <Slip words={sending.words} isNew>
            {sending.preview ? (
              <PreviewText preview={sending.preview} />
            ) : (
              <p className="text-muted">Reading…</p>
            )}
          </Slip>
        </div>
      )}

      <div className="sticky bottom-0 mt-auto bg-haldi pt-2 pb-4">
        {showExamples && !isPending && (
          <ul className="flex flex-wrap gap-x-5 pb-3">
            {EXAMPLES.map((example) => (
              <li key={example}>
                <button
                  type="button"
                  className="cursor-pointer py-1.5 text-left font-hand text-lg underline decoration-ink/40 underline-offset-4 hover:decoration-ink"
                  onClick={() => {
                    setText(example);
                    inputRef.current?.focus();
                  }}
                >
                  {example}
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p role="alert" className="pb-2 font-semibold text-rani-dark">
            {error}
          </p>
        )}

        <form
          className="rounded-lg bg-paper p-2 outline-2 outline-transparent focus-within:outline-ink"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          {preview && (
            <div className="mx-2 mt-1 mb-1.5 border-b-2 border-dashed border-rule pb-2">
              <PreviewText preview={preview} />
            </div>
          )}
          <div className="flex items-end gap-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(event) => {
                upload(event.target.files?.[0]);
                event.target.value = ""; // so the same file can be chosen again
              }}
            />
            <button
              type="button"
              aria-label="Add a bill"
              title="Add a photo or PDF of a bill"
              disabled={isPending}
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md text-ink hover:bg-haldi-light disabled:opacity-50"
              onClick={() => fileRef.current?.click()}
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="size-6 fill-none stroke-current stroke-2"
              >
                <path d="M3 8h4l2-3h6l2 3h4v12H3z" />
                <circle cx="12" cy="13.5" r="3.5" />
              </svg>
            </button>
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
              className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none py-2 font-hand text-xl leading-snug outline-none placeholder:text-muted"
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
          </div>
        </form>
      </div>
    </>
  );
}

function PreviewText({ preview }: { preview: Preview }) {
  return (
    <p>
      <span className="font-semibold">{preview.headline}</span>{" "}
      <span className="text-muted">{preview.details.join(", ")}</span>
    </p>
  );
}
