"use client";

import { useState } from "react";

import { Button } from "./button";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<"ready" | "copied" | "failed">("ready");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("ready"), 2000);
  }

  const text = { ready: label, copied: "Copied", failed: "Couldn't copy" };
  return (
    <Button variant="quiet" aria-live="polite" onClick={copy}>
      {text[state]}
    </Button>
  );
}
