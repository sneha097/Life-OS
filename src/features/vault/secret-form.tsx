"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { checkSensitivity } from "@/core/memory/sensitive";
import { shrinkPhoto } from "@/features/desk/shrink-photo";
import { saveItem } from "./items";
import { PhotoPicker } from "./photo-picker";

/**
 * Encrypts one secret on this device and saves it. A photo, such as an ID
 * card, can go with it or stand in for the secret.
 */
export function SecretForm({
  vaultKey,
  defaults = { name: "", secret: "" },
  defaultPhoto = null,
  onSaved,
}: {
  vaultKey: CryptoKey;
  defaults?: { name: string; secret: string };
  defaultPhoto?: File | null;
  onSaved?: () => void;
}) {
  const [photo, setPhoto] = useState<File | null>(defaultPhoto);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save(formData: FormData) {
    const name = String(formData.get("name")).trim();
    const secret = String(formData.get("secret"));
    if (!secret && !photo) return setError("Write the secret or add a photo.");
    if (checkSensitivity(`${name} is ${secret}`) === "never") {
      return setError(
        "Please don't keep card numbers, CVVs, OTPs or payment PINs here.",
      );
    }
    startTransition(async () => {
      try {
        const small = photo ? await shrinkPhoto(photo) : undefined;
        await saveItem(vaultKey, "secret", { name, secret }, small);
        setPhoto(null);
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
        />
      </div>
      <PhotoPicker photo={photo} onChange={setPhoto} />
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
