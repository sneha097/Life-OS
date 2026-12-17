"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { removeVaultItem } from "./actions";

/** Asks once more before deleting, because this can't be undone. */
export function DeleteVaultItem({ id }: { id: string }) {
  const [isSure, setIsSure] = useState(false);
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      variant="quiet"
      disabled={isPending}
      onBlur={() => setIsSure(false)}
      onClick={() =>
        isSure ? startTransition(() => removeVaultItem(id)) : setIsSure(true)
      }
    >
      {isSure ? "Delete for good?" : "Delete"}
    </Button>
  );
}
