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
  const pathname = usePathname();
  const isCurrent = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      className="border-b-2 border-transparent py-2 text-muted hover:text-ink aria-[current=page]:border-cloth aria-[current=page]:text-ink"
    >
      {children}
    </Link>
  );
}
