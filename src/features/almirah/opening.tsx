"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { OPENED_KEY, SEEN_CLASS } from "./opened";

/**
 * Closed doors that swing open the first time you see the almirah. A tiny
 * script in the root layout hides them before the first paint on later visits.
 */
export function OpeningDoors() {
  const [isDone, setIsDone] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const frame = useRef<HTMLDivElement>(null);

  // Below the fold, as on the front page, the doors wait until they're seen.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (readOpened()) document.documentElement.classList.add(SEEN_CLASS);
  }, []);

  function finish() {
    try {
      sessionStorage.setItem(OPENED_KEY, "1");
    } catch {
      // Private mode can refuse storage. The doors just open again next time.
    }
    setIsDone(true);
  }

  if (isDone) return null;

  return (
    <div
      ref={frame}
      aria-hidden
      className="opening-doors pointer-events-none absolute inset-0 z-10 flex perspective-[1400px]"
    >
      <div
        className={`steel-panel relative w-1/2 origin-left border-r-2 border-steel-dark backface-visible ${isInView ? "animate-door-left" : ""}`}
      >
        <span className="absolute top-1/2 right-4 h-20 w-3 -translate-y-1/2 rounded-full bg-brass" />
        <span className="absolute inset-x-6 top-8 h-4 rounded-xs bg-steel-dark/40" />
      </div>
      <div
        className={`steel-panel relative w-1/2 origin-right backface-visible ${isInView ? "animate-door-right" : ""}`}
        onAnimationEnd={finish}
      >
        <span className="absolute top-1/2 left-4 h-20 w-3 -translate-y-1/2 rounded-full bg-brass" />
        <span className="absolute inset-x-8 top-10 bottom-16 bg-linear-115 from-[#dff1ef] from-30% via-white via-45% to-[#b9dcd8] to-60%" />
      </div>
    </div>
  );
}

/** How long the locker or diary takes to open before the page changes. */
const OPENING_MS = 480;

/**
 * A link that plays its opening first: the dial spins and the handle turns,
 * or the diary's cover lifts. Children style themselves with
 * `group-data-opening:`.
 */
export function OpeningLink({
  href,
  place,
  className,
  children,
}: {
  href: string;
  /** Where saved things fly to, as on the other compartments. */
  place: string;
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [isOpening, setIsOpening] = useState(false);

  // The page loads while the door turns, so it's ready when the door is open.
  useEffect(() => {
    router.prefetch(href);
  }, [router, href]);

  // Coming back to the page shows it closed again.
  useEffect(() => {
    if (!isOpening) return;
    const reset = setTimeout(() => setIsOpening(false), OPENING_MS + 1200);
    return () => clearTimeout(reset);
  }, [isOpening]);

  return (
    <Link
      href={href}
      data-place={place}
      data-opening={isOpening || undefined}
      className={className}
      onClick={(event) => {
        const isNewTab =
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (isNewTab || event.button !== 0) return;
        event.preventDefault();
        if (isOpening) return;
        setIsOpening(true);
        const wait = matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : OPENING_MS;
        setTimeout(() => router.push(href), wait);
      }}
    >
      {children}
    </Link>
  );
}

function readOpened(): boolean {
  try {
    return sessionStorage.getItem(OPENED_KEY) === "1";
  } catch {
    return false;
  }
}
