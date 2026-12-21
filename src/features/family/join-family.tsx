"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { FormError } from "@/features/vault/form-error";
import { joinFamilyAction } from "./actions";

export function JoinFamily({
  code,
  familyName,
  suggestedName,
}: {
  code: string;
  familyName: string;
  suggestedName: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function join(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const problem = await joinFamilyAction(
        code,
        String(formData.get("myName")),
      ).catch(() => "That didn't work. Try again.");
      if (problem) setError(problem);
      else router.replace("/family");
    });
  }

  return (
    <form action={join} className="space-y-3">
      <p className="max-w-prose">
        You&apos;ve been invited to <strong>{familyName}</strong>. You&apos;ll
        see the notes and bills shared there, and can add your own. Your locker,
        diary, shelf and money stay private.
      </p>
      <TextField
        label="What does your family call you?"
        name="myName"
        defaultValue={suggestedName}
        maxLength={40}
        required
      />
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Joining…" : `Join ${familyName}`}
      </Button>
    </form>
  );
}
