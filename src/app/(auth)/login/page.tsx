import type { Metadata } from "next";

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
    <main className="min-h-dvh pb-12">
      <div className="bg-ink px-6 py-8 text-center sm:py-12">
        <h1 className="font-sign text-6xl leading-none text-haldi sm:text-8xl">
          LIFE OS
        </h1>
        <p className="mt-3 text-lg text-white">
          Likho, bhool jao. Write it down and forget about it.
        </p>
      </div>
      <div aria-hidden className="awning" />

      <div className="mx-auto mt-10 grid max-w-4xl items-start gap-10 px-5 md:grid-cols-2 md:gap-14">
        <section aria-label="What it does" className="space-y-5">
          <Slip words="Rahul ko kal 500 diye the dinner ke liye">
            <p className="text-lg">
              Expense <span className="amount">₹500</span>
            </p>
            <p className="text-muted">with Rahul, for dinner, yesterday</p>
          </Slip>
          <Slip words="paid the bijli bill">
            <p className="text-lg">
              Paid <span className="amount">₹1,850</span>
            </p>
            <p className="text-muted">
              Your saved electricity bill is now settled
            </p>
          </Slip>
        </section>

        <section aria-label="Log in or sign up" className="slip">
          <div className="p-6">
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
      </div>
    </main>
  );
}
