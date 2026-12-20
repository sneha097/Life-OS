"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const isCurrent = usePathname() === href;

  return (
    <Link
      href={href}
      prefetch
      aria-current={isCurrent ? "page" : undefined}
      className="px-1 py-2 font-semibold decoration-2 underline-offset-8 hover:underline aria-[current=page]:underline"
    >
      {children}
    </Link>
  );
}
