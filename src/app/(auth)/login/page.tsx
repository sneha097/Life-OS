import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/button";
import { Slip } from "@/components/slip";
import { logInWithGoogle } from "@/features/auth/actions";
import { GoogleButton } from "@/features/auth/google-button";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

const PROMISES = [
  {
    icon: "M3 18h18M5 18V9h5v9M13 18V6h5v12",
    text: "Ask “where did I park?” and get your own note back.",
  },
  {
    icon: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
    text: "A reminder on your phone before rent or a bill is due.",
  },
  {
    icon: "M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3M12 15v2",
    text: "Passwords are locked on your device before they're saved. Not even we can read them.",
  },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; mode?: string }>;
}) {
  const { error, mode } = await searchParams;
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const google =
    process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "on" ? (
      clientId ? (
        <GoogleButton clientId={clientId} fallback={redirectButton} />
      ) : (
        redirectButton
      )
    ) : undefined;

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
        <ul className="mt-8 hidden space-y-5 lg:block">
          {PROMISES.map(({ icon, text }) => (
            <li key={text} className="flex items-start gap-4 text-lg">
              <span className="grid size-11 shrink-0 place-items-center rounded-md bg-steel-dark text-brass">
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="size-6 fill-none stroke-current stroke-2"
                >
                  <path d={icon} />
                </svg>
              </span>
              <span className="pt-2">{text}</span>
            </li>
          ))}
        </ul>
      </div>

      <Slip>
        <div className="py-2">
          <LoginForm
            initialMode={mode === "signup" ? "signup" : "login"}
            google={google}
            initialState={{
              email: "",
              error: error && describeError(error),
            }}
          />
        </div>
      </Slip>
    </main>
  );
}

/** The older login, through Supabase's address. Used when Google's button can't load. */
const redirectButton = (
  <form action={logInWithGoogle}>
    <Button type="submit" variant="secondary" className="w-full">
      Continue with Google
    </Button>
  </form>
);

function describeError(error: string): string {
  return error === "google"
    ? "Google login didn't finish. Try again, or use your email."
    : "That link has expired or was opened in a different browser. Try again.";
}
