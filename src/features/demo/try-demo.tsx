"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { startDemo } from "./actions";

export function TryDemo() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  return (
    <div className="space-y-2">
      <Button
        variant="secondary"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            setError(
              await startDemo().catch((reason: unknown) => {
                // redirect() arrives here as a special error. Let it through.
                if (String(reason).includes("NEXT_REDIRECT")) throw reason;
                return "The demo didn't open. Try again in a moment.";
              }),
            );
          })
        }
      >
        {isPending ? "Opening the demo…" : "Explore with sample data"}
      </Button>
      <p className="text-muted">
        A ready-made account with bills, money, notes, a locker and a family
        space. No sign-up.
      </p>
      {error && (
        <p role="alert" className="font-semibold text-berry">
          {error}
        </p>
      )}
    </div>
  );
}
