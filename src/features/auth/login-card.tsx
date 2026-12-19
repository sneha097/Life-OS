import Link from "next/link";

import { Button } from "@/components/button";
import { Icon, type IconName } from "@/components/icon";
import { Slip } from "@/components/slip";
import { logInWithGoogle } from "./actions";
import { GoogleButton } from "./google-button";
import { LoginForm, type LoginMode } from "./login-form";

const PROMISES: { icon: IconName; text: string }[] = [
  {
    icon: "shelf",
    text: "Ask “where did I park?” and get your own note back.",
  },
  {
    icon: "bills",
    text: "A reminder on your phone before rent or a bill is due.",
  },
  {
    icon: "locker",
    text: "Passwords are locked on your device before they're saved. Not even we can read them.",
  },
];

/** What LIFE OS does, in three lines. */
export function Promises({ className = "" }: { className?: string }) {
  return (
    <ul className={`space-y-5 ${className}`}>
      {PROMISES.map(({ icon, text }) => (
        <li key={text} className="flex items-start gap-4 text-lg">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-steel-dark text-brass">
            <Icon name={icon} className="size-6" />
          </span>
          <span className="pt-2">{text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Log in or make an account, with Google first when it's turned on. */
export function LoginCard({
  initialMode = "login",
  error,
}: {
  initialMode?: LoginMode;
  error?: string;
}) {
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
    <Slip>
      <div className="py-2">
        <LoginForm
          initialMode={initialMode}
          google={google}
          initialState={{ email: "", error }}
        />
        <p className="mt-4 text-sm text-muted">
          By continuing, you agree to the{" "}
          <Link href="/terms" className="underline underline-offset-4">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-4">
            privacy
          </Link>{" "}
          policy.
        </p>
      </div>
    </Slip>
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
