"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { MIN_PASSPHRASE_LENGTH, recoverVault } from "@/core/vault/crypto";
import {
  finishRecovery,
  type OpenedRecovery,
  openRecovery,
  sendRecoveryLink,
} from "./actions";
import { FormError } from "./form-error";
import { useVault } from "./vault-provider";

/**
 * Where the email link lands. The server hands over the spare key, this
 * device opens the locker with it, and the user picks a new passphrase.
 */
export function RecoverForm({ isLinkOld }: { isLinkOld: boolean }) {
  const [opened, setOpened] = useState<OpenedRecovery | "failed">();

  useEffect(() => {
    let isCurrent = true;
    openRecovery().then(
      (result) => isCurrent && setOpened(result),
      () => isCurrent && setOpened("failed"),
    );
    return () => {
      isCurrent = false;
    };
  }, []);

  if (!opened) {
    return <p aria-busy="true">Checking your link…</p>;
  }
  if (opened === "failed") {
    return (
      <FormError>
        That didn&apos;t load. Check your connection and refresh the page.
      </FormError>
    );
  }
  if (opened.status === "off") {
    return (
      <div className="space-y-3">
        <p className="max-w-prose">
          Email recovery isn&apos;t turned on for your locker, so a link
          can&apos;t open it.
        </p>
        <Link href="/locker" className="font-semibold underline">
          Back to the locker
        </Link>
      </div>
    );
  }
  if (opened.status === "needs-link") {
    return <AskForLink isLinkOld={isLinkOld} />;
  }
  return <NewPassphrase opened={opened} />;
}

function AskForLink({ isLinkOld }: { isLinkOld: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ sent: boolean; error?: string }>();

  return (
    <div className="space-y-3">
      <p className="max-w-prose">
        {isLinkOld
          ? "That link has expired or was already used. "
          : "To get back in, open the link we email you. "}
        Links work for 30 minutes, on the device you asked from.
      </p>
      {result?.sent ? (
        <p role="status" className="font-semibold text-leaf">
          A new link is on its way. Check your email.
        </p>
      ) : (
        <>
          {result?.error && <FormError>{result.error}</FormError>}
          <Button
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const error = await sendRecoveryLink().catch(
                  () => "We couldn't send the email. Try again in a moment.",
                );
                setResult(error ? { sent: false, error } : { sent: true });
              })
            }
          >
            {isPending ? "Sending…" : "Email me a new link"}
          </Button>
        </>
      )}
    </div>
  );
}

function NewPassphrase({
  opened,
}: {
  opened: Extract<OpenedRecovery, { status: "ready" }>;
}) {
  const router = useRouter();
  const { setKey } = useVault();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save(formData: FormData) {
    const passphrase = String(formData.get("passphrase"));
    if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
      return setError(`Use at least ${MIN_PASSPHRASE_LENGTH} characters.`);
    }
    if (passphrase !== formData.get("again")) {
      return setError("The two passphrases are different.");
    }
    setError(null);
    startTransition(async () => {
      try {
        const recovered = await recoverVault(
          opened.recoveryKey,
          opened.lock,
          passphrase,
        );
        if (!recovered) {
          return setError(
            "The spare key doesn't fit this locker. Your old passphrase still works.",
          );
        }
        if (!(await finishRecovery(recovered.header, recovered.recovery))) {
          return setError(
            "The link has expired. Ask for a new one from the locker page.",
          );
        }
        setKey(recovered.key);
        router.replace("/locker");
      } catch {
        setError("That didn't save. Check your connection and try again.");
      }
    });
  }

  return (
    <form action={save} className="space-y-3">
      <p className="max-w-prose">
        Your link worked. Choose a new passphrase, and your locker and diary
        open with everything still in them.
      </p>
      <TextField
        label="New passphrase"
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
        {isPending ? "Opening your locker…" : "Save and open my locker"}
      </Button>
    </form>
  );
}
