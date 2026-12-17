import type { Metadata } from "next";

import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="grid min-h-dvh md:grid-cols-[2fr_3fr]">
      <section className="flex flex-col justify-end bg-cloth px-6 py-10 text-white md:px-10">
        <h1 className="text-4xl font-semibold md:text-5xl">LIFE OS</h1>
        <p className="mt-3 max-w-sm text-lg">
          Tell it anything. It keeps track of what you owe and who owes you, and
          it never guesses a number.
        </p>
      </section>

      <section className="flex items-center px-6 py-10 md:px-16">
        <div className="w-full max-w-sm">
          <LoginForm
            initialState={{
              email: "",
              error: error
                ? "That link has expired or was opened in a different browser. Try logging in."
                : undefined,
            }}
          />
        </div>
      </section>
    </main>
  );
}
