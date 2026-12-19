"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { saveUpiId } from "./actions";

/** The UPI ID that goes into "please pay me back" messages. */
export function UpiForm({ upiId }: { upiId: string | null }) {
  const [message, setMessage] = useState<{ text: string; isError: boolean }>();
  const [isPending, startTransition] = useTransition();

  return (
    <form
      action={(form) =>
        startTransition(async () => {
          const error = await saveUpiId(String(form.get("upiId") ?? ""));
          setMessage(
            error
              ? { text: error, isError: true }
              : { text: "Saved.", isError: false },
          );
        })
      }
      className="space-y-3"
    >
      <TextField
        label="Your UPI ID"
        name="upiId"
        defaultValue={upiId ?? ""}
        placeholder="name@okaxis"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      <div className="flex items-center gap-4">
        <Button type="submit" variant="secondary" disabled={isPending}>
          Save
        </Button>
        {message && (
          <p
            aria-live="polite"
            className={message.isError ? "text-berry" : "text-leaf"}
          >
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
