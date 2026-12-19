"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
} from "react";

import { Button } from "@/components/button";
import { Slip } from "@/components/slip";
import { type Place, readMessage } from "@/core/memory/place";
import { searchWords } from "@/core/memory/recall";
import { splitSecret } from "@/core/memory/sensitive";
import type { VaultHeader } from "@/core/vault/crypto";
import { flyTo } from "@/features/almirah/fly-to";
import { DiaryForm } from "@/features/vault/diary";
import { SecretForm } from "@/features/vault/secret-form";
import { VaultGate } from "@/features/vault/vault-gate";
import { useVault } from "@/features/vault/vault-provider";
import { sendMessage, uploadBill } from "./actions";
import { MAX_LENGTH, MessageBox } from "./message-box";
import { takeSharedItems } from "./shared-items";
import { shrinkPhoto } from "./shrink-photo";

const OFFLINE = "That didn't send. Check your connection and try again.";
const REFUSED =
  "Please don't keep card numbers, CVVs, OTPs or payment PINs here. If someone got into your account, they could use them.";
const QUESTIONS = ["What's due?", "Who owes me?", "What am I forgetting?"];

type Private = { place: "locker" | "diary"; words: string };

/** The box on the home screen, and whatever it needs to ask. */
export function Composer({
  initialText = "",
  vaultHeader,
  examples,
}: {
  /** Filled in for the user to check and send, never sent by itself. */
  initialText?: string;
  vaultHeader: VaultHeader | null;
  /** Tapping one fills the box with `text`, so they see how to write it. */
  examples: { label: string; text: string }[];
}) {
  const router = useRouter();
  const { setSearch } = useVault();
  const [text, setText] = useState(initialText);
  const [sending, setSending] = useState<string | null>(null);
  const [isPrivate, setIsPrivate] = useState<Private | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const boxRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function submit(message: string) {
    const words = message.trim();
    if (!words || isPending) return;
    setError(null);

    const { sensitivity, place } = readMessage(words, new Date());
    switch (sensitivity) {
      case "never":
        return setError(REFUSED);
      case "find":
        setSearch(searchWords(words).join(" "));
        return router.push("/locker");
      case "secret":
        setText("");
        return setIsPrivate({ place: "locker", words });
      case "diary":
        setText("");
        return setIsPrivate({ place: "diary", words });
      default:
        send(words, place);
    }
  }

  function send(words: string, place: Place | null, isPlainNote = false) {
    setText("");
    setIsPrivate(null);
    setSending(words);
    startTransition(async () => {
      const problem = await sendMessage(words, isPlainNote).catch(
        () => OFFLINE,
      );
      if (problem) {
        setError(problem);
        setText(words); // give the words back, so nothing is retyped
      } else if (place) {
        flyTo(place, words, boxRef.current);
      }
    });
  }

  function upload(file: File | undefined) {
    if (!file || isPending) return;
    setError(null);
    setSending(file.name);
    startTransition(async () => {
      const small = await shrinkPhoto(file).catch(() => null);
      if (!small) {
        return setError("I couldn't open that photo. Try a JPG, PNG or PDF.");
      }
      const formData = new FormData();
      formData.set("file", small);
      setError(await uploadBill(formData).catch(() => OFFLINE));
    });
  }

  const receive = useEffectEvent(
    ({ text: words, file }: Awaited<ReturnType<typeof takeSharedItems>>) => {
      if (file) upload(file);
      else if (words) setText(words.slice(0, MAX_LENGTH)); // they check it first
    },
  );
  useEffect(() => {
    void takeSharedItems().then(receive);
  }, []);
  // Clear "?write=" from the address, so a refresh doesn't fill it again.
  useEffect(() => {
    if (initialText) router.replace("/home", { scroll: false });
  }, [initialText, router]);

  /** Nothing private flies across the screen, only a closed envelope. */
  function keptPrivately(place: Place) {
    setIsPrivate(null);
    flyTo(place, "Sealed", boxRef.current);
  }

  return (
    <div className="space-y-4" ref={boxRef}>
      <MessageBox
        text={text}
        onChange={setText}
        onSubmit={() => submit(text)}
        isBusy={isPending}
        autoFocus={Boolean(initialText)}
      />

      {error && (
        <p role="alert" className="font-semibold text-berry">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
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
        <Button
          variant="secondary"
          disabled={isPending}
          onClick={() => fileRef.current?.click()}
        >
          Add a bill photo or PDF
        </Button>
        {QUESTIONS.map((question) => (
          <Button
            key={question}
            variant="secondary"
            disabled={isPending}
            onClick={() => submit(question)}
          >
            {question}
          </Button>
        ))}
      </div>

      {examples.length > 0 && !text && !isPrivate && (
        <p>
          New here? See how to save{" "}
          {examples.map((example, index) => (
            <span key={example.text}>
              {index > 0 && " or "}
              <button
                type="button"
                className="cursor-pointer text-left font-hand text-lg underline underline-offset-4"
                onClick={() => setText(example.text)}
              >
                {example.label}
              </button>
            </span>
          ))}
        </p>
      )}

      {isPending && sending && (
        <div role="status">
          <Slip words={sending} isNew>
            <p className="text-muted">Putting it away…</p>
          </Slip>
        </div>
      )}

      {isPrivate && (
        <Slip>
          <div className="space-y-4">
            <p>
              <span className="font-semibold">
                {isPrivate.place === "locker"
                  ? "This belongs in your locker."
                  : "This sounds like one for your diary."}
              </span>{" "}
              It hasn&apos;t left this device yet.
            </p>
            <VaultGate header={vaultHeader}>
              {(key) =>
                isPrivate.place === "locker" ? (
                  <SecretForm
                    vaultKey={key}
                    defaults={splitSecret(isPrivate.words)}
                    onSaved={() => keptPrivately("locker")}
                  />
                ) : (
                  <DiaryForm
                    vaultKey={key}
                    defaultText={isPrivate.words}
                    onSaved={() => keptPrivately("diary")}
                  />
                )
              }
            </VaultGate>
            <div className="flex flex-wrap gap-x-5 border-t-2 border-dashed border-rule pt-2">
              <Button
                variant="quiet"
                onClick={() => send(isPrivate.words, "shelf", true)}
              >
                It&apos;s not private, put it on the shelf
              </Button>
              <Button variant="quiet" onClick={() => setIsPrivate(null)}>
                Throw it away
              </Button>
            </div>
          </div>
        </Slip>
      )}
    </div>
  );
}
