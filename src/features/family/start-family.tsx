"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { FormError } from "@/features/vault/form-error";
import { createFamilyAction } from "./actions";

export function StartFamily({ suggestedName }: { suggestedName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function start(formData: FormData) {
    setError(null);
    startTransition(async () => {
      setError(
        await createFamilyAction(
          String(formData.get("familyName")),
          String(formData.get("myName")),
        ).catch(() => "That didn't save. Try again."),
      );
    });
  }

  return (
    <form action={start} className="space-y-3">
      <p className="max-w-prose">
        Keep the things your family shares in one place: the rent, the
        electricity bill, Mummy&apos;s medicines, the Wi-Fi name. Everyone you
        invite can see and update them.
      </p>
      <TextField
        label="Name it"
        name="familyName"
        placeholder="Singh family"
        maxLength={40}
        required
      />
      <TextField
        label="What does your family call you?"
        name="myName"
        defaultValue={suggestedName}
        maxLength={40}
        required
      />
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Making it…" : "Start a family space"}
      </Button>
      <p className="text-muted">
        Got an invite link from someone? Open it, and you&apos;ll join their
        space instead.
      </p>
    </form>
  );
}
