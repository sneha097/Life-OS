"use client";

import { useState, useTransition } from "react";

import { move } from "./actions";

const PLACES = [
  { to: "shelf", label: "Shelf, as a note" },
  { to: "bills", label: "Bills, as a reminder" },
  { to: "money", label: "Money" },
] as const;

type Place = (typeof PLACES)[number]["to"];

/** For when LIFE OS put something in the wrong place. */
export function MoveMenu({
  inputId,
  current,
}: {
  inputId: string;
  current: Place | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="mt-2 cursor-pointer text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        Wrong place?
      </button>
    );
  }

  return (
    <div className="mt-3 border-t-2 border-dashed border-rule pt-3">
      <p className="text-sm font-semibold">
        {hasFailed ? "That didn't move. Try again." : "Move it to"}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {PLACES.filter((place) => place.to !== current).map((place) => (
          <button
            key={place.to}
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                try {
                  await move(inputId, place.to);
                } catch {
                  setHasFailed(true);
                }
              })
            }
            className="min-h-10 cursor-pointer rounded-md bg-ink/10 px-3 font-semibold transition-colors hover:bg-ink/20 disabled:opacity-50"
          >
            {place.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="min-h-10 cursor-pointer px-2 text-muted hover:text-ink"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
