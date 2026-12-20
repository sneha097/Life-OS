"use client";

import { useState } from "react";

import { Button } from "@/components/button";
import { CopyButton } from "@/components/copy-button";
import { TextField } from "@/components/text-field";
import { searchWords } from "@/core/memory/recall";
import type { VaultHeader } from "@/core/vault/crypto";
import type { SealedItem } from "@/server/services/vault";
import { DeleteVaultItem } from "./delete-vault-item";
import { type OpenedItem, useOpenedItems } from "./items";
import { SealedPhoto } from "./sealed-photo";
import { SecretForm } from "./secret-form";
import type { RecoveryState } from "./recovery-state";
import { VaultGate } from "./vault-gate";
import { useVault } from "./vault-provider";

export function Locker({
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
      {(key) => <OpenLocker vaultKey={key} items={items} />}
    </VaultGate>
  );
}

function OpenLocker({
  vaultKey,
  items,
}: {
  vaultKey: CryptoKey;
  items: SealedItem[];
}) {
  const { lock, search, setSearch } = useVault();
  const [formId, setFormId] = useState(0);
  const result = useOpenedItems(vaultKey, "secret", items);

  const words = searchWords(search);
  const shown = result?.opened.filter((item) => {
    const name = item.name.toLowerCase();
    return words.length === 0 || words.some((word) => name.includes(word));
  });

  return (
    <div className="space-y-6">
      <SecretForm
        key={formId} // a new key clears the form after saving
        vaultKey={vaultKey}
        onSaved={() => setFormId((id) => id + 1)}
      />

      {items.length > 0 && (
        <div className="border-t-2 border-dashed border-rule pt-4">
          <TextField
            label="Find in your locker"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {shown === undefined ? (
            <p className="py-3 text-muted">Opening…</p>
          ) : (
            <ul className="mt-2 divide-y divide-rule">
              {shown.map((item) => (
                <SecretRow key={item.id} item={item} vaultKey={vaultKey} />
              ))}
              {shown.length === 0 && (
                <li className="py-3">Nothing here matches that.</li>
              )}
            </ul>
          )}
          {Boolean(result?.unreadable) && (
            <p className="text-berry">
              {result?.unreadable} could not be opened. They may be damaged.
            </p>
          )}
        </div>
      )}
      <Button variant="secondary" onClick={lock}>
        Lock it now
      </Button>
    </div>
  );
}

function SecretRow({
  item,
  vaultKey,
}: {
  item: OpenedItem<"secret">;
  vaultKey: CryptoKey;
}) {
  const [isShown, setIsShown] = useState(false);
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center gap-x-4">
        <div className="min-w-40 flex-1">
          <p className="font-semibold break-words">{item.name}</p>
          {item.secret && (
            <p className="font-mono break-all">
              {isShown ? item.secret : "••••••••"}
            </p>
          )}
          {!item.secret && item.photo && <p className="text-muted">Photo</p>}
        </div>
        <Button variant="quiet" onClick={() => setIsShown(!isShown)}>
          {isShown ? "Hide" : "Show"}
        </Button>
        {item.secret && <CopyButton value={item.secret} label="Copy" />}
        <DeleteVaultItem id={item.id} />
      </div>
      {/* Unlocked only when asked for, like the secret itself. */}
      {isShown && item.photo && (
        <SealedPhoto
          vaultKey={vaultKey}
          kind="secret"
          id={item.id}
          photo={item.photo}
          alt={item.name}
          className="mt-2 max-h-96 w-full rounded-sm"
        />
      )}
    </li>
  );
}
