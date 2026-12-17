"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import {
  changePassphrase,
  MIN_PASSPHRASE_LENGTH,
  type VaultHeader,
} from "@/core/vault/crypto";
import { saveNewVaultHeader } from "./actions";

/** Re-locks the key in the browser. Neither passphrase is ever sent. */
export function ChangeKeyForm({ header }: { header: VaultHeader }) {
  const [message, setMessage] = useState<{ text: string; isError: boolean }>();
  const [isPending, startTransition] = useTransition();

  function change(formData: FormData) {
    const fail = (text: string) => setMessage({ text, isError: true });
    const next = String(formData.get("new"));
    if (next.length < MIN_PASSPHRASE_LENGTH) {
      return fail(`Use at least ${MIN_PASSPHRASE_LENGTH} characters.`);
    }
    if (next !== formData.get("again")) {
      return fail("The two new passphrases are different.");
    }
    startTransition(async () => {
      try {
        const changed = await changePassphrase(
          String(formData.get("old")),
          next,
          header,
        );
        if (!changed) return fail("The old passphrase isn't right.");
        await saveNewVaultHeader(changed);
        setMessage({ text: "Your passphrase is changed.", isError: false });
      } catch {
        fail("That didn't save. Your old passphrase still works.");
      }
    });
  }

  return (
    <form action={change} className="space-y-3">
      <TextField
        label="Old passphrase"
        name="old"
        type="password"
        autoComplete="current-password"
        required
      />
      <TextField
        label="New passphrase"
        name="new"
        type="password"
        autoComplete="new-password"
        required
      />
      <TextField
        label="Type the new one again"
        name="again"
        type="password"
        autoComplete="new-password"
        required
      />
      {message && (
        <p
          role={message.isError ? "alert" : "status"}
          className={`font-semibold ${message.isError ? "text-berry" : "text-leaf"}`}
        >
          {message.text}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={isPending}>
        {isPending ? "Changing…" : "Change passphrase"}
      </Button>
    </form>
  );
}
