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
import { Icon } from "@/components/icon";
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
import { addPhoto, sendMessage } from "./actions";
import { MAX_LENGTH, MessageBox } from "./message-box";
import { takeSharedItems } from "./shared-items";
import { shrinkPhoto } from "./shrink-photo";

const OFFLINE = "That didn't send. Check your connection and try again.";
const REFUSED =
  "Please don't keep card numbers, CVVs, OTPs or payment PINs here. If someone got into your account, they could use them.";
const QUESTIONS = ["What's due?", "Who owes me?", "What am I forgetting?"];
const TEXT_PLACES = ["shelf", "bills", "money", "locker", "diary"] as const;
/** Photos can't be sealed on the device yet, so not the locker or diary. */
const PHOTO_PLACES = ["shelf", "bills"] as const;
const BILL_WORDS = /\b(bill|invoice|receipt|due|challan|recharge)\b/i;

interface Attachment {
  file: File;
  /** A preview of a photo. Null for a PDF. */
  url: string | null;
}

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
  const [chosen, setChosen] = useState<Place | null>(null);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const boxRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const guess = attachment
    ? guessPhotoPlace(attachment.file, text)
    : text.trim()
      ? readMessage(text, new Date()).place
      : null;

  function submit(message: string) {
    const words = message.trim();
    if (isPending) return;
    if (attachment) return sendPhoto(words);
    if (!words) return;
    setError(null);

    const { sensitivity, place } = readMessage(words, new Date());
    if (sensitivity === "never") return setError(REFUSED);
    // A password goes to the locker even if another place was picked.
    const where = sensitivity === "secret" ? "locker" : chosen;
    if (where === "locker" || where === "diary") {
      setText("");
      setChosen(null);
      return setIsPrivate({ place: where, words });
    }
    if (where) return send(words, where, false, where);

    switch (sensitivity) {
      case "find":
        setSearch(searchWords(words).join(" "));
        return router.push("/locker");
      case "diary":
        setText("");
        return setIsPrivate({ place: "diary", words });
      default:
        send(words, place);
    }
  }

  function send(
    words: string,
    place: Place | null,
    isPlainNote = false,
    picked: Place | null = null,
  ) {
    setText("");
    setChosen(null);
    setIsPrivate(null);
    setSending(words);
    startTransition(async () => {
      const problem = await sendMessage(words, isPlainNote, picked).catch(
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

  /** Holds a photo in the box, so the user can add words and pick a place. */
  function attach(file: File | undefined) {
    if (!file) return;
    setError(null);
    setChosen(null);
    setAttachment((old) => {
      if (old?.url) URL.revokeObjectURL(old.url);
      return {
        file,
        url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      };
    });
  }

  function detach() {
    if (attachment?.url) URL.revokeObjectURL(attachment.url);
    setAttachment(null);
    setChosen(null);
  }

  function sendPhoto(caption: string) {
    if (!attachment) return;
    const { file } = attachment;
    const place = chosen === "bills" || chosen === "shelf" ? chosen : guess;
    setError(null);
    setSending(caption || file.name);
    startTransition(async () => {
      const small = await shrinkPhoto(file).catch(() => null);
      if (!small) {
        return setError("I couldn't open that photo. Try a JPG, PNG or PDF.");
      }
      const formData = new FormData();
      formData.set("file", small);
      formData.set("caption", caption);
      formData.set("place", place ?? "shelf");
      const problem = await addPhoto(formData).catch(() => OFFLINE);
      setError(problem);
      if (!problem) {
        setText("");
        detach();
        flyTo(place ?? "shelf", caption || "Photo", boxRef.current);
      }
    });
  }

  const receive = useEffectEvent(
    ({ text: words, file }: Awaited<ReturnType<typeof takeSharedItems>>) => {
      if (file) attach(file);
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
        placeholder={attachment ? "Add a note about it (optional)" : undefined}
        attachment={
          attachment && (
            <div className="mb-2 flex items-center gap-3 border-b-2 border-dashed border-rule px-2 pb-3">
              {attachment.url ? (
                // A local preview: it hasn't been uploaded yet.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={attachment.url}
                  alt="The photo you picked"
                  className="size-16 rounded-sm object-cover"
                />
              ) : (
                <span className="grid size-16 place-items-center rounded-sm bg-ink/10 font-bold">
                  PDF
                </span>
              )}
              <p className="min-w-0 flex-1 truncate text-muted">
                {attachment.file.name}
              </p>
              <Button variant="quiet" onClick={detach} disabled={isPending}>
                Remove
              </Button>
            </div>
          )
        }
        placeChoice={{
          value: chosen,
          options: attachment ? PHOTO_PLACES : TEXT_PLACES,
          onChange: setChosen,
          guess,
        }}
      />

      {error && (
        <p role="alert" className="font-semibold text-berry">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {/* On a phone, "capture" opens the camera. On a laptop, a file picker. */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(event) => {
            attach(event.target.files?.[0]);
            event.target.value = ""; // so the same file can be chosen again
          }}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(event) => {
            attach(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Button
          variant="secondary"
          disabled={isPending}
          onClick={() => cameraRef.current?.click()}
          className="inline-flex items-center gap-2"
        >
          <Icon name="camera" />
          Take a photo
        </Button>
        <Button
          variant="secondary"
          disabled={isPending}
          onClick={() => galleryRef.current?.click()}
          className="inline-flex items-center gap-2"
        >
          <Icon name="image" />
          Photo or PDF
        </Button>
        {QUESTIONS.map((question) => (
          <Button
            key={question}
            variant="secondary"
            disabled={isPending}
            onClick={() => submit(question)}
            className="inline-flex items-center gap-2"
          >
            <Icon name="question" />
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

/** A PDF or a photo of a bill goes to Bills. Anything else, the shelf. */
function guessPhotoPlace(file: File, caption: string): "shelf" | "bills" {
  if (file.type === "application/pdf") return "bills";
  const words = caption.trim();
  return words &&
    (BILL_WORDS.test(words) || readMessage(words, new Date()).place === "bills")
    ? "bills"
    : "shelf";
}
