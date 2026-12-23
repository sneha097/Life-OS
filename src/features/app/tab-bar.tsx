"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  {
    href: "/home",
    label: "Home",
    icon: "M5 3h14v17H5zM12 3v17M9.5 11v2M14.5 11v2M7 20v1.5M17 20v1.5",
  },
  { href: "/shelf", label: "Shelf", icon: "M3 18h18M5 18V9h5v9M13 18V6h5v12" },
  {
    href: "/bills",
    label: "Bills",
    icon: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  },
  {
    href: "/money",
    label: "Money",
    icon: "M7 5h10M7 9h10M9 5c6 0 6 8 0 8H7l8 7",
  },
  {
    href: "/locker",
    label: "Locker",
    icon: "M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3M12 15v2",
  },
];

/** The bar at the bottom on phones, where a thumb can reach it. */
export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Places"
      className="fixed inset-x-0 bottom-0 z-20 bg-inside pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map(({ href, label, icon }) => (
          <li key={href}>
            <Link
              href={href}
              // Each tab is loaded in the background, so tapping it is instant.
              prefetch
              aria-current={pathname.startsWith(href) ? "page" : undefined}
              className="flex min-h-15 flex-col items-center justify-center gap-0.5 text-sm text-white focus-visible:-outline-offset-4 focus-visible:outline-brass aria-[current=page]:text-brass"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="size-6 fill-none stroke-current stroke-2"
              >
                <path d={icon} />
              </svg>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
