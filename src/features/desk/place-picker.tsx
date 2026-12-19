"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Icon } from "@/components/icon";
import type { Place } from "@/core/memory/place";

export const PLACE_DETAILS: Record<Place, { name: string; detail: string }> = {
  shelf: { name: "Shelf", detail: "Notes and photos" },
  bills: { name: "Bills", detail: "Bills, renewals and reminders" },
  money: { name: "Money", detail: "Who owes whom, and spending" },
  locker: { name: "Locker", detail: "Passwords, locked on this device" },
  diary: { name: "Diary", detail: "Only you can read it" },
};

/**
 * Where a message will go. "Auto" lets LIFE OS choose and shows its guess;
 * any other choice wins. A password is locked to the locker.
 */
export function PlacePicker({
  value,
  options,
  guess,
  onChange,
  lockedTo,
}: {
  value: Place | null;
  options: readonly Place[];
  guess: Place | null;
  onChange: (place: Place | null) => void;
  lockedTo: Place | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const listId = useId();
  const shown = lockedTo ?? value ?? guess;

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  function choose(place: Place | null) {
    onChange(place);
    setIsOpen(false);
  }

  const label = lockedTo
    ? PLACE_DETAILS[lockedTo].name
    : value
      ? PLACE_DETAILS[value].name
      : guess
        ? PLACE_DETAILS[guess].name
        : "Auto";

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        aria-label={`Keep in: ${value || lockedTo ? label : `Auto, ${label}`}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        disabled={Boolean(lockedTo)}
        title={lockedTo ? "Passwords always go to the locker" : undefined}
        onClick={() => setIsOpen((open) => !open)}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-ink/15 bg-paper py-1 pr-2.5 pl-3 text-sm font-semibold text-ink transition-colors hover:border-ink/40 disabled:cursor-default disabled:bg-ink/5"
      >
        {!value && !lockedTo && (
          <Icon name="auto" className="size-4 text-brass" />
        )}
        {shown && (value || lockedTo) && (
          <Icon name={shown} className="size-4" />
        )}
        <span>{label}</span>
        {!lockedTo && <Icon name="chevron" className="size-4 text-muted" />}
      </button>

      {isOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Keep in"
          className="absolute top-full right-0 z-30 mt-2 w-64 rounded-lg bg-paper p-1.5 shadow-[0_8px_30px_#0c2f2b40] ring-1 ring-ink/10"
        >
          <Option
            isSelected={value === null}
            icon="auto"
            name="Auto"
            detail={
              guess
                ? `LIFE OS picks: ${PLACE_DETAILS[guess].name}`
                : "LIFE OS picks the place"
            }
            onChoose={() => choose(null)}
          />
          {options.map((place) => (
            <Option
              key={place}
              isSelected={value === place}
              icon={place}
              name={PLACE_DETAILS[place].name}
              detail={PLACE_DETAILS[place].detail}
              onChoose={() => choose(place)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Option({
  isSelected,
  icon,
  name,
  detail,
  onChoose,
}: {
  isSelected: boolean;
  icon: Place | "auto";
  name: string;
  detail: string;
  onChoose: () => void;
}) {
  return (
    <li role="option" aria-selected={isSelected}>
      <button
        type="button"
        onClick={onChoose}
        className="flex w-full cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-left hover:bg-ink/8 aria-selected:bg-ink/8"
      >
        <span className="grid size-8 place-items-center rounded-md bg-steel-dark text-brass">
          <Icon name={icon} className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{name}</span>
          <span className="block text-sm text-muted">{detail}</span>
        </span>
        {isSelected && <Icon name="check" className="size-4 text-leaf" />}
      </button>
    </li>
  );
}
