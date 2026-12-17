"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { deleteMyAccount } from "./actions";

const CONFIRM_WORD = "DELETE";

export function DeleteAccount() {
  const [word, setWord] = useState("");
  const [hasFailed, setHasFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <details>
      <summary className="cursor-pointer font-semibold text-berry">
        Delete my account
      </summary>
      <div className="mt-3 space-y-3">
        <p>
          This deletes your account and everything in your almirah, for good.
          Download your data first if you might want it.
        </p>
        <TextField
          label={`Type ${CONFIRM_WORD} to confirm`}
          value={word}
          autoComplete="off"
          onChange={(event) => setWord(event.target.value)}
        />
        {hasFailed && (
          <p role="alert" className="font-semibold text-berry">
            That didn&apos;t work, and your account is still here. Try again.
          </p>
        )}
        <Button
          variant="secondary"
          disabled={isPending || word !== CONFIRM_WORD}
          onClick={() =>
            startTransition(async () => {
              const isDone = await deleteMyAccount();
              if (!isDone) setHasFailed(true);
            })
          }
        >
          Delete everything
        </Button>
      </div>
    </details>
  );
}
