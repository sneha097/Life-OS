"use client";

import type { Place } from "@/core/memory/place";

/**
 * Messages written while offline wait here, in this browser, and are sent in
 * order once the connection is back. Only plain messages: locker and diary
 * entries and photos need the connection when they're saved.
 */
export interface Waiting {
  id: string;
  text: string;
  chosen: Place | null;
  isPlainNote: boolean;
  tries: number;
}

const KEY = "life-os-outbox";
/** After this many failed sends with a connection, it's given back. */
export const MAX_TRIES = 5;
const EMPTY: Waiting[] = [];

let cache: Waiting[] | null = null;
const listeners = new Set<() => void>();

export function subscribeOutbox(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) changed(); // another tab sent or added one
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function readOutbox(): Waiting[] {
  if (cache) return cache;
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(stored) ? stored : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

export const serverOutbox = () => EMPTY;

export function addToOutbox(message: Omit<Waiting, "id" | "tries">) {
  write([...readOutbox(), { ...message, id: crypto.randomUUID(), tries: 0 }]);
}

export function removeFromOutbox(id: string) {
  write(readOutbox().filter((message) => message.id !== id));
}

export function countTry(id: string) {
  write(
    readOutbox().map((message) =>
      message.id === id ? { ...message, tries: message.tries + 1 } : message,
    ),
  );
}

function write(messages: Waiting[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(messages));
  } catch {
    // Storage can be full or refused. It still waits until this tab closes.
  }
  cache = messages;
  listeners.forEach((listener) => listener());
}

function changed() {
  cache = null;
  listeners.forEach((listener) => listener());
}
