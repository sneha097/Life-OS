import Link from "next/link";

import { TryIt } from "@/features/try-it/try-it";

export default function FrontPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-16 xl:max-w-6xl">
      <header className="flex items-center justify-between py-4">
        <span className="display text-2xl">LIFE OS</span>
        <nav aria-label="Account" className="flex items-center gap-2">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-md px-4 font-semibold transition-colors hover:bg-ink/10"
          >
            Log in
          </Link>
          <Link
            href="/login?mode=signup"
            className="inline-flex min-h-11 items-center rounded-md bg-steel-dark px-4 font-semibold text-white transition-colors hover:bg-inside"
          >
            Get started
          </Link>
        </nav>
      </header>

      <TryIt>
        <h1 className="pt-6 display text-4xl sm:text-6xl">
          Stop texting yourself.
        </h1>
        <p className="mt-4 mb-6 text-xl">
          PNRs, passwords, where you parked, who owes you. Write it here once,
          in English or Hinglish, and just ask when you need it.
        </p>
      </TryIt>
    </main>
  );
}
