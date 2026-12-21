"use client";

import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/button";
import { openWithPasskey } from "@/core/vault/crypto";
import { listPasskeysAction } from "./actions";
import { FormError } from "./form-error";
import { getPasskeySecret, hasPasskeys } from "./passkey";
import { useVault } from "./vault-provider";

type Passkeys = Awaited<ReturnType<typeof listPasskeysAction>>;

/** Shows a fingerprint button above the passphrase, if this account has one set up. */
export function PasskeyUnlock() {
  const { setKey } = useVault();
  const [passkeys, setPasskeys] = useState<Passkeys>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!hasPasskeys()) return;
    let isCurrent = true;
    listPasskeysAction().then(
      (list) => isCurrent && setPasskeys(list),
      () => {}, // the passphrase still works
    );
    return () => {
      isCurrent = false;
    };
  }, []);

  if (passkeys.length === 0) return null;

  function unlock() {
    setError(null);
    startTransition(async () => {
      const used = await getPasskeySecret(passkeys);
      const lock = passkeys.find(
        ({ credentialId }) => credentialId === used?.credentialId,
      );
      const key = used && lock && (await openWithPasskey(used.secret, lock));
      if (key) setKey(key);
      else setError("That didn't work. Use your passphrase instead.");
    });
  }

  return (
    <div className="space-y-3 border-b border-ink/15 pb-4">
      <Button onClick={unlock} disabled={isPending}>
        {isPending ? "Waiting for you…" : "Unlock with fingerprint or face"}
      </Button>
      {error && <FormError>{error}</FormError>}
    </div>
  );
}
