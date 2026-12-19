import type { Metadata } from "next";
import Link from "next/link";

import { LoginCard, Promises } from "@/features/auth/login-card";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; mode?: string }>;
}) {
  const { error, mode } = await searchParams;

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl content-center items-center gap-8 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-20">
      <div>
        <Link
          href="/"
          className="display text-2xl underline-offset-4 hover:underline"
        >
          LIFE OS
        </Link>
        <h1 className="mt-6 display text-4xl lg:mt-10 lg:text-5xl">
          Everything you text yourself, in one almirah.
        </h1>
        <Promises className="mt-8 hidden lg:block" />
      </div>

      <LoginCard
        initialMode={mode === "signup" ? "signup" : "login"}
        error={error && describeError(error)}
      />
    </main>
  );
}

function describeError(error: string): string {
  return error === "google"
    ? "Google login didn't finish. Try again, or use your email."
    : "That link has expired or was opened in a different browser. Try again.";
}
