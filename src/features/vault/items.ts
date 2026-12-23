"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import "@/core/zod-setup";

import { open, openBytes, seal, sealBytes } from "@/core/vault/crypto";
import type { SealedItem, VaultItemKind } from "@/server/services/vault";
import { addVaultItem, removeVaultItem, uploadSealedPhoto } from "./actions";

/** How to unlock an entry's photo. The photo itself sits in storage. */
const photoSchema = z.object({ iv: z.string(), type: z.string() });
export type SealedPhotoRef = z.infer<typeof photoSchema>;

const SCHEMAS = {
  secret: z.object({
    name: z.string(),
    secret: z.string(),
    photo: photoSchema.optional(),
  }),
  diary: z.object({ text: z.string(), photo: photoSchema.optional() }),
};

type Values = { [Kind in VaultItemKind]: z.infer<(typeof SCHEMAS)[Kind]> };

export type OpenedItem<Kind extends VaultItemKind> = Values[Kind] & {
  id: string;
  createdAt: Date;
};

/** Ties each entry to its own id, so entries can't be swapped around. */
const contextOf = (kind: VaultItemKind, id: string) => `${kind}:${id}`;

const photoContextOf = (kind: VaultItemKind, id: string) =>
  `${contextOf(kind, id)}:photo`;

/**
 * Encrypts an entry, and its photo if there is one, on this device, then
 * saves them. If the entry fails to save, its photo is removed again.
 */
export async function saveItem<Kind extends VaultItemKind>(
  key: CryptoKey,
  kind: Kind,
  value: Values[Kind],
  photo?: File,
): Promise<void> {
  const id = crypto.randomUUID();
  let ref: SealedPhotoRef | undefined;
  if (photo) {
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const { iv, data } = await sealBytes(key, bytes, photoContextOf(kind, id));
    const form = new FormData();
    form.set("id", id);
    form.set("file", new Blob([data as BlobPart]));
    await uploadSealedPhoto(form);
    ref = { iv, type: photo.type || "image/jpeg" };
  }
  const sealed = await seal(
    key,
    ref ? { ...value, photo: ref } : value,
    contextOf(kind, id),
  );
  try {
    await addVaultItem({ id, kind, ...sealed });
  } catch (error) {
    if (ref) await removeVaultItem(id).catch(() => {});
    throw error;
  }
}

/** Unlocks an entry's photo on this device. Null while it works. */
export function useSealedPhoto(
  key: CryptoKey,
  kind: VaultItemKind,
  id: string,
  ref: SealedPhotoRef | undefined,
): { url: string | null; hasFailed: boolean } {
  const [state, setState] = useState<{
    url: string | null;
    hasFailed: boolean;
  }>({ url: null, hasFailed: false });

  useEffect(() => {
    if (!ref) return;
    let url: string | null = null;
    let isCurrent = true;
    void (async () => {
      const response = await fetch(`/sealed/${id}`);
      if (!response.ok) throw new Error("Missing photo");
      const plain = await openBytes(
        key,
        await response.arrayBuffer(),
        ref.iv,
        photoContextOf(kind, id),
      );
      url = URL.createObjectURL(new Blob([plain], { type: ref.type }));
      if (isCurrent) setState({ url, hasFailed: false });
    })().catch(() => isCurrent && setState({ url: null, hasFailed: true }));
    return () => {
      isCurrent = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, kind, id, ref]);

  return state;
}

/** Opens entries on this device. Null while it works. */
export function useOpenedItems<Kind extends VaultItemKind>(
  key: CryptoKey,
  kind: Kind,
  items: SealedItem[],
): { opened: OpenedItem<Kind>[]; unreadable: number } | null {
  const [result, setResult] = useState<{
    opened: OpenedItem<Kind>[];
    unreadable: number;
  } | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void Promise.allSettled(
      items.map(async (item) => ({
        ...(SCHEMAS[kind].parse(
          await open(key, item, contextOf(kind, item.id)),
        ) as Values[Kind]),
        id: item.id,
        createdAt: item.createdAt,
      })),
    ).then((results) => {
      if (!isCurrent) return;
      const opened = results.flatMap((entry) =>
        entry.status === "fulfilled" ? [entry.value] : [],
      );
      setResult({ opened, unreadable: results.length - opened.length });
    });
    return () => {
      isCurrent = false;
    };
  }, [key, kind, items]);

  return result;
}
