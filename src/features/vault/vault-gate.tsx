"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import {
  createVault,
  MIN_PASSPHRASE_LENGTH,
  unlockVault,
  type VaultHeader,
} from "@/core/vault/crypto";
import { createVaultAction, emptyVault } from "./actions";
import { useVault } from "./vault-provider";

/** Shows its children only once the locker is open. */
export function VaultGate({
  header,
  children,
}: {
  header: VaultHeader | null;
  children: (key: CryptoKey) => React.ReactNode;
}) {
  const { key } = useVault();
  if (key && header) return children(key);
  return header ? <UnlockForm header={header} /> : <SetupForm />;
}

function SetupForm() {
  const { setKey } = useVault();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function create(formData: FormData) {
    const passphrase = String(formData.get("passphrase"));
    if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
      return setError(`Use at least ${MIN_PASSPHRASE_LENGTH} characters.`);
    }
    if (passphrase !== formData.get("again")) {
      return setError("The two passphrases are different.");
    }
    startTransition(async () => {
      try {
        const { header, key } = await createVault(passphrase);
        if (await createVaultAction(header)) setKey(key);
        else setError("You already have a key. Refresh the page to use it.");
      } catch {
        setError("That didn't save. Check your connection and try again.");
      }
    });
  }

  return (
    <form action={create} className="space-y-3">
      <h2 className="display text-2xl">Make a key for your locker and diary</h2>
      <p className="max-w-prose">
        Choose a passphrase that isn&apos;t your login password. Four or five
        random words work well. Everything is scrambled on this device before
        it&apos;s saved, so nobody else can read it, not even us.
      </p>
      <p className="max-w-prose font-semibold text-berry">
        If you forget it, nobody can open your locker or diary again. Write it
        down somewhere safe.
      </p>
      <TextField
        label="Passphrase"
        name="passphrase"
        type="password"
        autoComplete="new-password"
        required
      />
      <TextField
        label="Type it again"
        name="again"
        type="password"
        autoComplete="new-password"
        required
      />
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Making your key…" : "Make my key"}
      </Button>
    </form>
  );
}

function UnlockForm({ header }: { header: VaultHeader }) {
  const { setKey } = useVault();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function unlock(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const key = await unlockVault(String(formData.get("passphrase")), header);
      if (key) setKey(key);
      else setError("That's not the right passphrase.");
    });
  }

  return (
    <div className="space-y-3">
      <form action={unlock} className="space-y-3">
        <TextField
          label="Your locker passphrase"
          name="passphrase"
          type="password"
          autoComplete="current-password"
          required
        />
        {error && <FormError>{error}</FormError>}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Opening…" : "Unlock"}
        </Button>
      </form>
      <StartAgain />
    </div>
  );
}

const CONFIRM_WORD = "EMPTY";

function StartAgain() {
  const [isPending, startTransition] = useTransition();
  const [word, setWord] = useState("");
  const [hasFailed, setHasFailed] = useState(false);

  return (
    <details>
      <summary className="cursor-pointer text-muted">
        I forgot my passphrase
      </summary>
      <div className="mt-2 space-y-3">
        <p className="max-w-prose">
          It can&apos;t be recovered. You can empty the locker and the diary and
          make a new key. This deletes everything in both, for good.
        </p>
        <TextField
          label={`Type ${CONFIRM_WORD} to confirm`}
          value={word}
          autoComplete="off"
          onChange={(event) => setWord(event.target.value)}
        />
        {hasFailed && <FormError>That didn&apos;t work. Try again.</FormError>}
        <Button
          variant="secondary"
          disabled={isPending || word !== CONFIRM_WORD}
          onClick={() =>
            startTransition(async () => {
              await emptyVault().catch(() => setHasFailed(true));
            })
          }
        >
          Delete everything and start again
        </Button>
      </div>
    </details>
  );
}

function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="font-semibold text-berry">
      {children}
    </p>
  );
}
