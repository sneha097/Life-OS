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
      className="rounded-md px-2.5 py-2 font-semibold text-white outline-offset-0 hover:bg-white/15 focus-visible:outline-haldi aria-[current=page]:bg-haldi aria-[current=page]:text-ink sm:px-4"
    >
      {children}
    </Link>
  );
}
