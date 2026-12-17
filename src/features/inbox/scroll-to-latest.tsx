"use client";

import { useEffect } from "react";

/** Moves to the newest message on load and whenever one is added. */
export function ScrollToLatest({ latestId }: { latestId: string }) {
  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [latestId]);

  return null;
}
