"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/button";

/** Chrome's event for showing its own install dialog. Not in TypeScript yet. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

const never = () => () => {};

/** True once the page runs in the browser, so both renders match. */
export function useIsBrowser(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

export function InstallCard() {
  const isBrowser = useIsBrowser();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const keep = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", keep);
    return () => window.removeEventListener("beforeinstallprompt", keep);
  }, []);

  if (!isBrowser) return null;
  if (matchMedia("(display-mode: standalone)").matches) {
    return (
      <p>
        LIFE OS is installed. On Android you can also share a message, ticket or
        bill straight into it.
      </p>
    );
  }
  if (/iphone|ipad/i.test(navigator.userAgent)) {
    return (
      <p>
        In Safari, tap the Share button, then “Add to Home Screen”. After that
        you can turn on notifications.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <p>
        Open it like any other app. On Android you can also share a WhatsApp
        message, ticket or bill straight into it.
      </p>
      {prompt ? (
        <Button
          onClick={async () => {
            await prompt.prompt();
            setPrompt(null); // the browser allows one use
          }}
        >
          Install LIFE OS
        </Button>
      ) : (
        <p className="text-muted">
          Open your browser&apos;s menu and choose “Install app” or “Add to Home
          screen”.
        </p>
      )}
    </div>
  );
}
