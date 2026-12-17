"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { open, seal } from "@/core/vault/crypto";
import type { SealedItem, VaultItemKind } from "@/server/services/vault";
import { addVaultItem } from "./actions";

const SCHEMAS = {
  secret: z.object({ name: z.string(), secret: z.string() }),
  diary: z.object({ text: z.string() }),
};

type Values = { [Kind in VaultItemKind]: z.infer<(typeof SCHEMAS)[Kind]> };

export type OpenedItem<Kind extends VaultItemKind> = Values[Kind] & {
  id: string;
  createdAt: Date;
};

/** Ties each entry to its own id, so entries can't be swapped around. */
const contextOf = (kind: VaultItemKind, id: string) => `${kind}:${id}`;

export async function saveItem<Kind extends VaultItemKind>(
  key: CryptoKey,
  kind: Kind,
  value: Values[Kind],
): Promise<void> {
  const id = crypto.randomUUID();
  const sealed = await seal(key, value, contextOf(kind, id));
  await addVaultItem({ id, kind, ...sealed });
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
