"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { addRecovery, type VaultHeader } from "@/core/vault/crypto";
import { turnOffRecovery, turnOnRecovery } from "@/features/vault/actions";
import { FormError } from "@/features/vault/form-error";

/** Turns locker recovery by email on or off for a locker that exists. */
export function RecoverySetting({
  header,
  isOn,
}: {
  header: VaultHeader;
  isOn: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (isOn) {
    return (
      <div className="space-y-3">
        <p className="max-w-prose">
          <span className="font-semibold">On.</span> If you forget your
          passphrase, a link to your email gets you back in, with nothing lost.
        </p>
        {error && <FormError>{error}</FormError>}
        <Button
          variant="secondary"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              await turnOffRecovery().catch(() =>
                setError("That didn't save. Try again."),
              );
            })
          }
        >
          {isPending ? "Turning off…" : "Turn off email recovery"}
        </Button>
      </div>
    );
  }

  function turnOn(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        const recovery = await addRecovery(
          String(formData.get("passphrase")),
          header,
        );
        if (!recovery) return setError("That's not the right passphrase.");
        if (!(await turnOnRecovery(recovery))) {
          setError("That didn't save. Try again.");
        }
      } catch {
        setError("That didn't save. Check your connection and try again.");
      }
    });
  }

  return (
    <form action={turnOn} className="space-y-3">
      <p className="max-w-prose">
        <span className="font-semibold">Off.</span> If you forget your
        passphrase, nobody can open your locker or diary. Turn this on to get
        back in with a link to your email instead. LIFE OS then keeps a spare
        key, sealed, that only comes out after you open that link.
      </p>
      <TextField
        label="Your locker passphrase"
        name="passphrase"
        type="password"
        autoComplete="current-password"
        required
      />
      {error && <FormError>{error}</FormError>}
      <Button type="submit" variant="secondary" disabled={isPending}>
        {isPending ? "Turning on…" : "Turn on email recovery"}
      </Button>
    </form>
  );
}
