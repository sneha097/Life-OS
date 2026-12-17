"use client";

import { useEffect } from "react";

/** Starts public/sw.js, which handles offline, sharing and notifications. */
export function RegisterWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => console.warn("Offline mode and sharing are unavailable."));
  }, []);

  return null;
}
