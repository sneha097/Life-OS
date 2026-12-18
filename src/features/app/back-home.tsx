"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Pages wider than the usual column. */
const WIDE = ["/bills"];

/** On every page but home, one tap back to the almirah. */
export function BackHome() {
  const pathname = usePathname();
  if (pathname === "/home") return null;
  const width = WIDE.some((page) => pathname.startsWith(page))
    ? "max-w-4xl"
    : "max-w-2xl";

  return (
    <div className={`mx-auto w-full px-4 pt-2 ${width}`}>
      <Link
        href="/home"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-paper/70 py-1 pr-4 pl-2.5 font-semibold transition-colors hover:bg-paper"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="size-5 fill-none stroke-current stroke-[2.5]"
        >
          <path d="M15 5l-7 7 7 7" />
        </svg>
        Back to almirah
      </Link>
    </div>
  );
}
