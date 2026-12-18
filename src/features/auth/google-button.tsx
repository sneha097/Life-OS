"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { logInWithGoogleToken } from "./actions";

const SCRIPT_URL = "https://accounts.google.com/gsi/client";
const BUTTON_WIDTH = { min: 200, max: 400 };

/**
 * Google's own button. Google hands the login to this page, so its screen
 * names our site, not Supabase's address. If Google's script can't load,
 * `fallback` shows the older redirect login instead.
 */
export function GoogleButton({
  clientId,
  fallback,
}: {
  clientId: string;
  fallback: React.ReactNode;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    // A fresh nonce for every try: Google puts its hash inside the login,
    // and Supabase refuses a login that doesn't match. Nobody can replay one.
    const nonce = randomNonce();

    loadScript()
      .then(async () => {
        const hashedNonce = await sha256Hex(nonce);
        const element = slot.current;
        if (cancelled || !element || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          nonce: hashedNonce,
          use_fedcm_for_prompt: true,
          context: "signin",
          callback: ({ credential }) => {
            setError(undefined);
            startTransition(async () => {
              const result = await logInWithGoogleToken(credential, nonce);
              // Only reached when the login failed; success leaves the page.
              setError(result.error);
              setAttempt((count) => count + 1);
            });
          },
        });
        element.replaceChildren();
        window.google.accounts.id.renderButton(element, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          width: Math.min(
            BUTTON_WIDTH.max,
            Math.max(BUTTON_WIDTH.min, element.offsetWidth),
          ),
        });
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
    };
  }, [clientId, attempt]);

  if (failed) return fallback;

  return (
    <div aria-busy={isPending}>
      <div ref={slot} className="flex min-h-11 justify-center" />
      {isPending && <p className="mt-3 text-center">Opening your almirah…</p>}
      {error && (
        <p role="alert" className="mt-3 font-semibold text-berry">
          {error}
        </p>
      )}
    </div>
  );
}

let scriptPromise: Promise<void> | undefined;

function loadScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = undefined;
      reject(new Error("Google's sign-in script didn't load"));
    };
    document.head.append(script);
  });
  return scriptPromise;
}

function randomNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, "");
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** The small part of Google Identity Services that we use. */
interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        nonce: string;
        use_fedcm_for_prompt: boolean;
        context: "signin";
        callback: (response: { credential: string }) => void;
      }): void;
      renderButton(element: HTMLElement, options: object): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}
