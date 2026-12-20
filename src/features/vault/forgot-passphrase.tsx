"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { emptyVault, sendRecoveryLink } from "./actions";
import { FormError } from "./form-error";

/**
 * With email recovery on, a link gets the user back in and nothing is lost.
 * Without it, the only way forward is to empty the locker and start again.
 */
export function ForgotPassphrase({ hasRecovery }: { hasRecovery: boolean }) {
  return (
    <details>
      <summary className="cursor-pointer text-muted">
        I forgot my passphrase
      </summary>
      <div className="mt-2 space-y-4">
        {hasRecovery ? (
          <>
            <EmailLink />
            <details>
              <summary className="cursor-pointer text-muted">
                I can&apos;t get into my email either
              </summary>
              <div className="mt-2">
                <StartAgain />
              </div>
            </details>
          </>
        ) : (
          <StartAgain />
        )}
      </div>
    </details>
  );
}

function EmailLink() {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ sent: boolean; error?: string }>();

  if (result?.sent) {
    return (
      <p role="status" className="max-w-prose font-semibold text-leaf">
        Check your email. Open the link on this phone or computer within 30
        minutes, and you can choose a new passphrase. Everything inside stays.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="max-w-prose">
        We&apos;ll email you a link. Open it, choose a new passphrase, and
        everything in your locker and diary is still there.
      </p>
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
        {isPending ? "Sending…" : "Email me a link"}
      </Button>
    </div>
  );
}

const CONFIRM_WORD = "EMPTY";

function StartAgain() {
  const [isPending, startTransition] = useTransition();
  const [word, setWord] = useState("");
  const [hasFailed, setHasFailed] = useState(false);

  return (
    <div className="space-y-3">
      <p className="max-w-prose">
        You can empty the locker and the diary and make a new key. This deletes
        everything in both, for good.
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
  );
}
