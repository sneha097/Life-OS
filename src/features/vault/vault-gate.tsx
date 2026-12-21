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
import { createVaultAction } from "./actions";
import { ForgotPassphrase } from "./forgot-passphrase";
import { FormError } from "./form-error";
import { PasskeyUnlock } from "./passkey-unlock";
import type { RecoveryState } from "./recovery-state";
import { useVault } from "./vault-provider";

/** Shows its children only once the locker is open. */
export function VaultGate({
  header,
  recovery,
  children,
}: {
  header: VaultHeader | null;
  recovery: RecoveryState;
  children: (key: CryptoKey) => React.ReactNode;
}) {
  const { key } = useVault();
  if (key && header) return children(key);
  return header ? (
    <UnlockForm header={header} hasRecovery={recovery === "on"} />
  ) : (
    <SetupForm canRecover={recovery !== "unavailable"} />
  );
}

function SetupForm({ canRecover }: { canRecover: boolean }) {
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
        const withRecovery = canRecover && formData.get("recovery") === "on";
        const { header, key, recovery } = await createVault(
          passphrase,
          withRecovery,
        );
        if (await createVaultAction(header, recovery)) setKey(key);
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
      {!canRecover && (
        <p className="max-w-prose font-semibold text-berry">
          If you forget it, nobody can open your locker or diary again. Write it
          down somewhere safe.
        </p>
      )}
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
      {canRecover && (
        <label className="flex max-w-prose gap-3 rounded-md bg-ink/5 p-3">
          <input
            type="checkbox"
            name="recovery"
            defaultChecked
            className="mt-1 size-5 shrink-0 accent-leaf"
          />
          <span>
            <span className="block font-semibold">
              If I forget it, let me back in with a link to my email
            </span>
            <span className="text-muted">
              Nothing is lost if you forget. To do this, LIFE OS keeps a spare
              key, sealed, that only comes out after you open that link. Leave
              this off if you&apos;d rather nobody could ever help you get in.
            </span>
          </span>
        </label>
      )}
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Making your key…" : "Make my key"}
      </Button>
    </form>
  );
}

function UnlockForm({
  header,
  hasRecovery,
}: {
  header: VaultHeader;
  hasRecovery: boolean;
}) {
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
      <PasskeyUnlock />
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
      <ForgotPassphrase hasRecovery={hasRecovery} />
    </div>
  );
}
