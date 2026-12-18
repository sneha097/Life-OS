import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/button";
import { Slip } from "@/components/slip";
import { logInWithGoogle } from "@/features/auth/actions";
import { GoogleButton } from "@/features/auth/google-button";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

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
          New here? The same steps make your account.
        </p>
      </div>
      <Slip>
        {process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "on" && (
          <div className="mb-4 border-b-2 border-dashed border-rule pb-5">
            {clientId ? (
              <GoogleButton clientId={clientId} fallback={redirectButton} />
            ) : (
              redirectButton
            )}
          </div>
        )}
        <LoginForm
          initialState={{
            email: "",
            error: error && describeError(error),
          }}
        />
      </Slip>
    </main>
  );
}

/** The older login, through Supabase's address. Used when Google's button can't load. */
const redirectButton = (
  <form action={logInWithGoogle}>
    <Button type="submit" className="w-full">
      Continue with Google
    </Button>
  </form>
);

function describeError(error: string): string {
  return error === "google"
    ? "Google login didn't finish. Try again, or use your email."
    : "That link has expired or was opened in a different browser. Try again.";
}
