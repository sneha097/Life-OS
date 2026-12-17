"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { DEFAULT_TIME_ZONE } from "@/core/dates";
import type { VaultHeader } from "@/core/vault/crypto";
import type { SealedItem } from "@/server/services/vault";
import { DeleteVaultItem } from "./delete-vault-item";
import { saveItem, useOpenedItems } from "./items";
import { VaultGate } from "./vault-gate";
import { useVault } from "./vault-provider";

export function Diary({
  header,
  items,
}: {
  header: VaultHeader | null;
  items: SealedItem[];
}) {
  return (
    <VaultGate header={header}>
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
          <p className="font-hand text-xl leading-relaxed break-words whitespace-pre-wrap">
            {entry.text}
          </p>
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
  onSaved,
}: {
  vaultKey: CryptoKey;
  defaultText?: string;
  onSaved?: () => void;
}) {
  const [text, setText] = useState(defaultText);
  const [hasFailed, setHasFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      try {
        await saveItem(vaultKey, "diary", { text: text.trim() });
        setText("");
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
          required
          className="field-sizing-content min-h-40 w-full resize-none rounded-md border border-muted/60 bg-[repeating-linear-gradient(transparent_0_31px,var(--color-rule)_31px_32px)] bg-local px-3 font-hand text-xl leading-8"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      {hasFailed && (
        <p role="alert" className="font-semibold text-berry">
          That didn&apos;t save. Check your connection and try again.
        </p>
      )}
      <Button type="submit" disabled={isPending || !text.trim()}>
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
