"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { checkSensitivity } from "@/core/memory/sensitive";
import { saveItem } from "./items";

/** Encrypts one secret on this device and saves it. */
export function SecretForm({
  vaultKey,
  defaults = { name: "", secret: "" },
  onSaved,
}: {
  vaultKey: CryptoKey;
  defaults?: { name: string; secret: string };
  onSaved?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save(formData: FormData) {
    const name = String(formData.get("name")).trim();
    const secret = String(formData.get("secret"));
    if (checkSensitivity(`${name} is ${secret}`) === "never") {
      return setError(
        "Please don't keep card numbers, CVVs, OTPs or payment PINs here.",
      );
    }
    startTransition(async () => {
      try {
        await saveItem(vaultKey, "secret", { name, secret });
        setError(null);
        onSaved?.();
      } catch {
        setError("That didn't save. Check your connection and try again.");
      }
    });
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault(); // keeps what was typed if saving fails
        save(new FormData(event.currentTarget));
      }}
    >
      <div className="flex flex-wrap gap-3">
        <TextField
          label="What is it?"
          name="name"
          defaultValue={defaults.name}
          placeholder="Wi-Fi password"
          maxLength={80}
          autoComplete="off"
          required
        />
        <TextField
          label="The secret"
          name="secret"
          defaultValue={defaults.secret}
          maxLength={2000}
          autoComplete="off"
          spellCheck={false}
          required
        />
      </div>
      {error && (
        <p role="alert" className="font-semibold text-berry">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isPending}>
        Put in locker
      </Button>
    </form>
  );
}
