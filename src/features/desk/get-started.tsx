"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { Icon } from "@/components/icon";

const HIDDEN_KEY = "get-started-hidden";

/**
 * Four first steps for a new person, ticked off as they go. It leaves once
 * they're all done, or when it's hidden on this device.
 */
export function GetStarted({
  hasSaved,
  hasLocker,
  hasReminders,
}: {
  hasSaved: boolean;
  hasLocker: boolean;
  hasReminders: boolean;
}) {
  const isHidden = useSyncExternalStore(subscribe, readHidden, () => true);
  const isInstalled = useSyncExternalStore(
    subscribe,
    () => matchMedia("(display-mode: standalone)").matches,
    () => false,
  );

  const steps = [
    {
      done: hasSaved,
      text: "Write your first note, bill or money",
      href: null,
    },
    { done: hasLocker, text: "Make a key for your locker", href: "/locker" },
    { done: hasReminders, text: "Turn on reminders", href: "/account" },
    { done: isInstalled, text: "Put LIFE OS on your phone", href: "/account" },
  ];
  const left = steps.filter((step) => !step.done).length;
  if (isHidden || left === 0) return null;

  return (
    <section
      aria-labelledby="get-started"
      className="mt-6 rounded-lg border-2 border-dashed border-ink/25 p-4"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="get-started" className="text-lg font-bold">
          Get started
          <span className="ml-2 font-normal text-muted">
            {steps.length - left} of {steps.length} done
          </span>
        </h2>
        <button
          type="button"
          onClick={hide}
          className="cursor-pointer text-sm text-muted underline underline-offset-4 hover:text-ink"
        >
          Hide
        </button>
      </div>
      <ol className="mt-3 space-y-2">
        {steps.map(({ done, text, href }) => (
          <li key={text} className="flex items-center gap-3">
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full ${done ? "bg-leaf text-white" : "border-2 border-ink/30"}`}
            >
              {done && <Icon name="check" className="size-4" />}
            </span>
            {done || !href ? (
              <span className={done ? "text-muted line-through" : ""}>
                {text}
              </span>
            ) : (
              <Link
                href={href}
                className="font-semibold underline underline-offset-4"
              >
                {text}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

function hide() {
  try {
    localStorage.setItem(HIDDEN_KEY, "1");
  } catch {
    // Private mode can refuse. It just shows again next time.
  }
  listeners.forEach((listener) => listener());
}
