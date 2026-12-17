import type { Metadata } from "next";
import Link from "next/link";

import { Slip } from "@/components/slip";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-6 px-4 py-10">
      <div>
        <Link
          href="/"
          className="display text-2xl underline-offset-4 hover:underline"
        >
          LIFE OS
        </Link>
        <h1 className="mt-6 display text-4xl">Open your almirah</h1>
        <p className="mt-2 text-lg">
          Log in, or use the same form to make a new account.
        </p>
      </div>
      <Slip>
        <LoginForm
          initialState={{
            email: "",
            error: error
              ? "That link has expired or was opened in a different browser. Try logging in."
              : undefined,
          }}
        />
      </Slip>
    </main>
  );
}
