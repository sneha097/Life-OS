import Link from "next/link";

import { NavLink } from "@/components/nav-link";
import { logOut } from "@/features/auth/actions";
import { VaultProvider } from "@/features/vault/vault-provider";
import { requireUser } from "@/server/auth/session";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireUser();

  return (
    <VaultProvider>
      <header className="mx-auto flex w-full max-w-4xl items-center gap-5 px-4 py-3 sm:gap-7">
        <Link href="/home" className="display text-xl sm:text-2xl">
          LIFE OS
        </Link>
        <nav aria-label="Main" className="flex gap-3 sm:gap-5">
          <NavLink href="/home">Almirah</NavLink>
          <NavLink href="/history">History</NavLink>
        </nav>
        <form action={logOut} className="ml-auto">
          <button
            type="submit"
            className="cursor-pointer px-1 py-2 font-semibold decoration-2 underline-offset-8 hover:underline"
          >
            Log out
          </button>
        </form>
      </header>
      {children}
    </VaultProvider>
  );
}
