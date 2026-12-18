"use client";

import { useOptimistic, useState, useTransition } from "react";

import { changeSetting } from "./actions";

/** One on/off choice, saved the moment it's flipped. */
export function SettingSwitch({
  name,
  label,
  detail,
  isOn,
}: {
  name: "smartSearch" | "morningSummary";
  label: string;
  detail: React.ReactNode;
  isOn: boolean;
}) {
  const [shownOn, showOn] = useOptimistic(isOn);
  const [hasFailed, setHasFailed] = useState(false);
  const [, startTransition] = useTransition();

  function flip() {
    setHasFailed(false);
    startTransition(async () => {
      showOn(!shownOn);
      try {
        await changeSetting({ [name]: !shownOn });
      } catch {
        setHasFailed(true);
      }
    });
  }

  return (
    <div className="flex items-start justify-between gap-5 py-3 first:pt-0 last:pb-0">
      <div>
        <p id={`${name}-label`} className="font-semibold">
          {label}
        </p>
        <div className="text-muted">{detail}</div>
        {hasFailed && (
          <p className="text-berry">That didn&apos;t save. Try again.</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={shownOn}
        aria-labelledby={`${name}-label`}
        onClick={flip}
        className="group relative mt-1 h-8 w-14 shrink-0 cursor-pointer rounded-full bg-ink/20 transition-colors aria-checked:bg-steel-dark"
      >
        <span className="absolute top-1 left-1 size-6 rounded-full bg-paper shadow transition-transform group-aria-checked:translate-x-6" />
      </button>
    </div>
  );
}
