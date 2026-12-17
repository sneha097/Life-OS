"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { undo } from "./actions";

export function UndoButton({
  inputId,
  label = "Undo",
}: {
  inputId: string;
  label?: string;
}) {
  const [hasFailed, setHasFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="quiet"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          try {
            await undo(inputId);
          } catch {
            setHasFailed(true);
          }
        })
      }
    >
      {hasFailed ? "Failed. Try again" : label}
    </Button>
  );
}
