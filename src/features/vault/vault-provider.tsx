"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

interface Vault {
  /** Null while locked. It lives in memory only, so a refresh locks it. */
  key: CryptoKey | null;
  setKey: (key: CryptoKey) => void;
  lock: () => void;
  /** What to look for when the locker opens. */
  search: string;
  setSearch: (search: string) => void;
}

const VaultContext = createContext<Vault | null>(null);
const LOCK_AFTER_MS = 5 * 60_000;
/** Leaving the app, or the phone sleeping, locks it sooner. */
const LOCK_WHEN_AWAY_MS = 60_000;

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [search, setSearch] = useState("");
  const lock = useCallback(() => setKey(null), []);

  useEffect(() => {
    if (!key) return;
    let lastUsed = Date.now();
    const onUse = () => {
      lastUsed = Date.now();
    };
    // Checks the clock, because timers stop while a laptop sleeps.
    const timer = setInterval(() => {
      if (Date.now() - lastUsed > LOCK_AFTER_MS) lock();
    }, 5_000);
    let leftAt: number | null = null;
    const onVisibility = () => {
      if (document.hidden) {
        leftAt = Date.now();
      } else if (leftAt !== null && Date.now() - leftAt > LOCK_WHEN_AWAY_MS) {
        lock();
      }
    };
    window.addEventListener("pointerdown", onUse);
    window.addEventListener("keydown", onUse);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointerdown", onUse);
      window.removeEventListener("keydown", onUse);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [key, lock]);

  const vault = useMemo(
    () => ({ key, setKey, lock, search, setSearch }),
    [key, lock, search],
  );
  return <VaultContext value={vault}>{children}</VaultContext>;
}

export function useVault(): Vault {
  const vault = useContext(VaultContext);
  if (!vault) throw new Error("useVault needs a VaultProvider above it");
  return vault;
}
