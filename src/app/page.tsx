import Link from "next/link";

import { TryIt } from "@/features/try-it/try-it";

export default function FrontPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-16">
      <header className="flex items-center justify-between py-4">
        <span className="display text-2xl">LIFE OS</span>
        <Link
          href="/login"
          className="px-1 py-2 font-semibold underline decoration-2 underline-offset-8"
        >
          Log in
        </Link>
      </header>

      <div className="mx-auto max-w-2xl pt-6 pb-6">
        <h1 className="display text-4xl sm:text-6xl">Stop texting yourself.</h1>
        <p className="mt-4 text-xl">
          PNRs, passwords, where you parked, who owes you. Write it here once,
          in English or Hinglish, and just ask when you need it.
        </p>
      </div>
      <TryIt />
    </main>
  );
}
