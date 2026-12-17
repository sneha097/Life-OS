import Link from "next/link";

import { TryIt } from "@/features/try-it/try-it";

export default function FrontPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-16 xl:max-w-6xl">
      <header className="flex items-center justify-between py-4">
        <span className="display text-2xl">LIFE OS</span>
        <Link
          href="/login"
          className="px-1 py-2 font-semibold underline decoration-2 underline-offset-8"
        >
          Log in
        </Link>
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
