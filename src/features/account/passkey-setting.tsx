"use client";

import { useState, useSyncExternalStore, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { lockForPasskey, type VaultHeader } from "@/core/vault/crypto";
import {
  addPasskeyAction,
  removePasskeyAction,
} from "@/features/vault/actions";
import { FormError } from "@/features/vault/form-error";
import {
  createPasskey,
  describeThisDevice,
  hasPasskeys,
} from "@/features/vault/passkey";

export interface PasskeyRow {
  id: string;
  label: string;
  addedOn: string;
}

const noSubscribe = () => () => {};

/** Lists the devices that can open the locker, and adds this one. */
export function PasskeySetting({
  header,
  passkeys,
  email,
  name,
}: {
  header: VaultHeader;
  passkeys: PasskeyRow[];
  email: string;
  name: string;
}) {
  // Passkeys only exist in the browser, so the server renders "no".
  const isSupported = useSyncExternalStore(
    noSubscribe,
    hasPasskeys,
    () => false,
  );

  return (
    <div className="space-y-4">
      {passkeys.length > 0 ? (
        <ul className="space-y-2">
          {passkeys.map((passkey) => (
            <DeviceRow key={passkey.id} passkey={passkey} />
          ))}
        </ul>
      ) : (
        <p className="max-w-prose">
          Open your locker and diary with your fingerprint or face, instead of
          typing the passphrase each time. Your passphrase still works too.
        </p>
      )}
      {isSupported ? (
        <AddDevice header={header} email={email} name={name} />
      ) : (
        <p className="text-muted">This browser can&apos;t use passkeys.</p>
      )}
    </div>
  );
}

function DeviceRow({ passkey }: { passkey: PasskeyRow }) {
  const [isPending, startTransition] = useTransition();
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-ink/5 p-3">
      <span>
        <span className="block font-semibold">{passkey.label}</span>
        <span className="text-muted">Added {passkey.addedOn}</span>
      </span>
      <Button
        variant="secondary"
        disabled={isPending}
        onClick={() => startTransition(() => removePasskeyAction(passkey.id))}
      >
        {isPending ? "Removing…" : "Remove"}
      </Button>
    </li>
  );
}

function AddDevice({
  header,
  email,
  name,
}: {
  header: VaultHeader;
  email: string;
  name: string;
}) {
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [isPending, startTransition] = useTransition();

  function add(formData: FormData) {
    setMessage(undefined);
    startTransition(async () => {
      const passphrase = String(formData.get("passphrase"));
      // Check the passphrase first, so nobody touches the sensor for nothing.
      if (!(await lockForPasskey(passphrase, header, new Uint8Array(32)))) {
        return setMessage({
          ok: false,
          text: "That's not the right passphrase.",
        });
      }
      const made = await createPasskey({ email, name });
      if (made.status === "unsupported") {
        return setMessage({
          ok: false,
          text: "This device can't give LIFE OS a passkey secret. It works on most Android phones, iPhones on iOS 18 or newer, and Windows Hello.",
        });
      }
      if (made.status === "cancelled") {
        return setMessage({
          ok: false,
          text: "Nothing was set up. Try again when you're ready.",
        });
      }
      const lock = await lockForPasskey(passphrase, header, made.secret);
      const isSaved =
        lock &&
        (await addPasskeyAction({
          credentialId: made.credentialId,
          salt: made.salt,
          label: describeThisDevice(),
          ...lock,
        }).catch(() => false));
      setMessage(
        isSaved
          ? {
              ok: true,
              text: "Done. Next time, tap “Unlock with fingerprint or face”.",
            }
          : { ok: false, text: "That didn't save. Try again." },
      );
    });
  }

  return (
    <form action={add} className="space-y-3">
      <TextField
        label="Your locker passphrase"
        name="passphrase"
        type="password"
        autoComplete="current-password"
        required
      />
      {message &&
        (message.ok ? (
          <p role="status" className="font-semibold text-leaf">
            {message.text}
          </p>
        ) : (
          <FormError>{message.text}</FormError>
        ))}
      <Button type="submit" variant="secondary" disabled={isPending}>
        {isPending ? "Setting up…" : "Use fingerprint or face on this device"}
      </Button>
    </form>
  );
}
