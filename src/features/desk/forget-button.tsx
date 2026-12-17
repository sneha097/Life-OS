"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { forget } from "./actions";

/** Asks once more before deleting, because this can't be undone. */
export function ForgetButton({ inputId }: { inputId: string }) {
  const [isSure, setIsSure] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="quiet"
      className="shrink-0"
      disabled={isPending}
      onBlur={() => setIsSure(false)}
      onClick={() =>
        isSure ? startTransition(() => forget(inputId)) : setIsSure(true)
      }
    >
      {isSure ? "Delete for good?" : "Delete"}
    </Button>
  );
}
