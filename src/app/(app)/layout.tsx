import Link from "next/link";

import { NavLink } from "@/components/nav-link";
import { logOut } from "@/features/auth/actions";
import { requireUser } from "@/server/auth/session";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireUser();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10">
        <div className="bg-ink">
          <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-4 py-2.5 sm:gap-6">
            <Link
              href="/inbox"
              className="font-sign text-xl leading-none whitespace-nowrap text-haldi focus-visible:outline-haldi sm:text-3xl"
            >
              LIFE OS
            </Link>
            <nav aria-label="Main" className="flex gap-0.5 sm:gap-1">
              <NavLink href="/inbox">Inbox</NavLink>
              <NavLink href="/bills">Bills</NavLink>
              <NavLink href="/people">People</NavLink>
            </nav>
            <form action={logOut} className="ml-auto">
              <button
                type="submit"
                aria-label="Log out"
                className="grid size-11 cursor-pointer place-items-center rounded-md text-white hover:bg-white/15 focus-visible:outline-haldi"
              >
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="size-6 fill-none stroke-current stroke-2"
                >
                  <path d="M14 4H5v16h9M10 12h10m-4-4 4 4-4 4" />
                </svg>
              </button>
            </form>
          </div>
        </div>
        <div aria-hidden className="awning" />
      </header>
      {children}
    </div>
  );
}
