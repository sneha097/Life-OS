"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { DEFAULT_TIME_ZONE } from "@/core/dates";
import type { VaultHeader } from "@/core/vault/crypto";
import type { SealedItem } from "@/server/services/vault";
import { DeleteVaultItem } from "./delete-vault-item";
import { SealedPhoto } from "./sealed-photo";
import { PhotoPicker } from "./photo-picker";
import { shrinkPhoto } from "@/features/desk/shrink-photo";
import { saveItem, useOpenedItems } from "./items";
import type { RecoveryState } from "./recovery-state";
import { VaultGate } from "./vault-gate";
import { useVault } from "./vault-provider";

export function Diary({
  header,
  recovery,
  items,
}: {
  header: VaultHeader | null;
  recovery: RecoveryState;
  items: SealedItem[];
}) {
  return (
    <VaultGate header={header} recovery={recovery}>
      {(key) => <OpenDiary vaultKey={key} items={items} />}
    </VaultGate>
  );
}

function OpenDiary({
  vaultKey,
  items,
}: {
  vaultKey: CryptoKey;
  items: SealedItem[];
}) {
  const { lock } = useVault();
  const result = useOpenedItems(vaultKey, "diary", items);

  return (
    <div className="space-y-6">
      <DiaryForm vaultKey={vaultKey} />
      {result?.opened.map((entry) => (
        <article
          key={entry.id}
          className="border-t-2 border-dashed border-rule pt-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-muted">{formatMoment(entry.createdAt)}</h2>
            <DeleteVaultItem id={entry.id} />
          </div>
          {entry.photo && (
            <SealedPhoto
              vaultKey={vaultKey}
              kind="diary"
              id={entry.id}
              photo={entry.photo}
              alt={entry.text || "Diary photo"}
              className="mt-2 max-h-96 w-full rounded-sm"
            />
          )}
          {entry.text && (
            <p className="font-hand text-xl leading-relaxed break-words whitespace-pre-wrap">
              {entry.text}
            </p>
          )}
        </article>
      ))}
      <Button variant="secondary" onClick={lock}>
        Close and lock
      </Button>
    </div>
  );
}

export function DiaryForm({
  vaultKey,
  defaultText = "",
  defaultPhoto = null,
  onSaved,
}: {
  vaultKey: CryptoKey;
  defaultText?: string;
  defaultPhoto?: File | null;
  onSaved?: () => void;
}) {
  const [text, setText] = useState(defaultText);
  const [photo, setPhoto] = useState<File | null>(defaultPhoto);
  const [hasFailed, setHasFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      try {
        const small = photo ? await shrinkPhoto(photo) : undefined;
        await saveItem(vaultKey, "diary", { text: text.trim() }, small);
        setText("");
        setPhoto(null);
        setHasFailed(false);
        onSaved?.();
      } catch {
        setHasFailed(true); // the words stay in the box
      }
    });
  }

  return (
    <form action={save} className="space-y-3">
      <label className="block">
        <span className="mb-1 block font-semibold">Dear diary</span>
        <textarea
          value={text}
          maxLength={10_000}
          rows={5}
          className="field-sizing-content min-h-40 w-full resize-none rounded-md border border-muted/60 bg-[repeating-linear-gradient(transparent_0_31px,var(--color-rule)_31px_32px)] bg-local px-3 font-hand text-xl leading-8"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <PhotoPicker photo={photo} onChange={setPhoto} />
      {hasFailed && (
        <p role="alert" className="font-semibold text-berry">
          That didn&apos;t save. Check your connection and try again.
        </p>
      )}
      <Button type="submit" disabled={isPending || (!text.trim() && !photo)}>
        Put in diary
      </Button>
    </form>
  );
}

function formatMoment(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: DEFAULT_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
