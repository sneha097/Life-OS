import Link from "next/link";

import { NavLink } from "@/components/nav-link";
import { BackHome } from "@/features/app/back-home";
import { DemoStrip } from "@/features/demo/demo-strip";
import { RegisterWorker } from "@/features/app/register-worker";
import { TabBar } from "@/features/app/tab-bar";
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
      <RegisterWorker />
      <DemoStrip />
      <header className="mx-auto flex w-full max-w-4xl items-center xl:max-w-6xl gap-5 px-4 py-3 sm:gap-7">
        <Link href="/home" className="display text-xl sm:text-2xl">
          LIFE OS
        </Link>
        <nav aria-label="Main" className="ml-auto flex gap-3 lg:gap-5">
          {/* On phones and small tablets the tab bar has these. */}
          <span className="hidden md:contents">
            <NavLink href="/home">Home</NavLink>
            <NavLink href="/shelf">Shelf</NavLink>
            <NavLink href="/bills">Bills</NavLink>
            <NavLink href="/money">Money</NavLink>
            <NavLink href="/locker">Locker</NavLink>
          </span>
          <NavLink href="/family">Family</NavLink>
          <NavLink href="/history">History</NavLink>
          <NavLink href="/account">Account</NavLink>
        </nav>
      </header>
      <div className="pb-24 md:pb-0">
        <BackHome />
        {children}
      </div>
      <TabBar />
    </VaultProvider>
  );
}
